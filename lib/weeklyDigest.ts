import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { formatResendFrom } from "@/lib/marketing";
import { buildWeeklyDigestEmail } from "@/lib/weeklyDigestTemplate";
import {
  createUnsubscribeToken,
  getSiteUrl,
} from "@/lib/weeklyDigestToken";

/**
 * Weekly, personalized opportunity digest.
 *
 * The ranking is deliberately done in application code rather than with SQL
 * `LIKE`/JSON filters: a digest run only loads the live opportunities once, and
 * every expert is scored against that same small snapshot. That keeps the
 * matching rules readable and avoids one database round trip per user.
 */

export type WeeklyDigestOpportunity = {
  id: string;
  slug: string | null;
  title: string;
  aiLabName: string;
  description: string;
  tags: unknown;
  category: string | null;
  region: string | null;
  jobLocationType: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  datePosted: Date | null;
  createdAt: Date;
  platform: {
    name: string;
    logoUrl: string | null;
  };
};

export type WeeklyDigestProfile = {
  fullName?: string | null;
  headline?: string | null;
  country?: string | null;
  stateRegion?: string | null;
  languages?: string | null;
  skills?: unknown;
  areasOfExpertise?: string | null;
};

export type WeeklyDigestMatches = {
  jobs: WeeklyDigestOpportunity[];
  isFallback: boolean;
  profileIncomplete: boolean;
};

export const digestProfileSelect = {
  fullName: true,
  headline: true,
  country: true,
  stateRegion: true,
  languages: true,
  skills: true,
  areasOfExpertise: true,
} as const;

export const digestOpportunitySelect = {
  id: true,
  slug: true,
  title: true,
  aiLabName: true,
  description: true,
  tags: true,
  category: true,
  region: true,
  jobLocationType: true,
  salaryMin: true,
  salaryMax: true,
  currency: true,
  datePosted: true,
  createdAt: true,
  platform: {
    select: { name: true, logoUrl: true },
  },
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;
const RECENT_DAYS = 14;
const RELEVANT_DAYS = 30;
const MAX_DIGEST_JOBS = 5;
const FALLBACK_JOBS = 4;
const SIX_DAYS_MS = 6 * DAY_MS;
const RESEND_BATCH_SIZE = 100;
const RESEND_BATCH_DELAY_MS = 1000;

function normalize(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function termMatches(haystack: string, term: string): boolean {
  const needle = normalize(term);
  if (!needle) return false;

  // Two-letter terms ("US", "AI") match far too much as substrings, so short
  // terms are matched on token boundaries instead.
  if (needle.length <= 2) {
    return new RegExp(
      `(^|[^a-z0-9])${escapeRegExp(needle)}([^a-z0-9]|$)`,
    ).test(haystack);
  }

  return haystack.includes(needle);
}

function toArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry) => toArray(entry));
  }
  if (typeof value === "string") {
    return value.trim() ? [value.trim()] : [];
  }
  return [];
}

function splitList(value: string | null | undefined): string[] {
  if (!value) return [];
  return value
    .split(/[,;/|\n]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function uniqueTerms(terms: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const term of terms) {
    const key = normalize(term);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(term);
  }
  return result;
}

function postedAt(job: WeeklyDigestOpportunity): number {
  return (job.datePosted ?? job.createdAt).getTime();
}

function isGlobalJob(job: WeeklyDigestOpportunity): boolean {
  const region = normalize(job.region ?? "");
  const workType = normalize(job.jobLocationType ?? "");
  const combined = `${region} ${workType}`;

  if (/global|worldwide|anywhere/.test(combined)) {
    return true;
  }

  // A remote role with no country restriction is global by definition; a remote
  // role tied to a specific region ("United States") is not.
  return /remote/.test(workType) && (!region || /remote/.test(region));
}

function jobHaystack(job: WeeklyDigestOpportunity): string {
  return normalize(
    [
      job.title,
      job.aiLabName,
      job.category ?? "",
      job.region ?? "",
      job.jobLocationType ?? "",
      Array.isArray(job.tags) ? job.tags.join(" ") : "",
      job.description,
      job.platform.name,
    ].join(" "),
  );
}

type ScoredJob = {
  job: WeeklyDigestOpportunity;
  score: number;
  directMatch: boolean;
  posted: number;
};

export function matchWeeklyDigestOpportunities({
  profile,
  opportunities,
  appliedOpportunityIds = new Set<string>(),
  now = new Date(),
}: {
  profile: WeeklyDigestProfile | null | undefined;
  opportunities: WeeklyDigestOpportunity[];
  appliedOpportunityIds?: ReadonlySet<string>;
  now?: Date;
}): WeeklyDigestMatches {
  const skills = uniqueTerms([
    ...toArray(profile?.skills),
    ...splitList(profile?.areasOfExpertise),
  ]);
  const languages = uniqueTerms(splitList(profile?.languages));
  const locationTerms = uniqueTerms([
    ...splitList(profile?.country),
    ...splitList(profile?.stateRegion),
  ]);

  const profileIncomplete =
    skills.length === 0 && languages.length === 0 && locationTerms.length === 0;

  const scored: ScoredJob[] = [];

  for (const job of opportunities) {
    if (!job.slug || appliedOpportunityIds.has(job.id)) {
      continue;
    }

    const haystack = jobHaystack(job);
    const locationText = normalize(
      [job.region ?? "", job.jobLocationType ?? ""].join(" "),
    );

    let score = 0;
    let directMatch = false;

    if (locationTerms.some((term) => termMatches(locationText, term))) {
      score += 4;
      directMatch = true;
    } else if (isGlobalJob(job)) {
      score += 1;
    }

    const matchingSkills = skills.filter((skill) =>
      termMatches(haystack, skill),
    );
    if (matchingSkills.length > 0) {
      score += Math.min(matchingSkills.length * 2, 10);
      directMatch = true;
    }

    const matchingLanguages = languages.filter((language) =>
      termMatches(haystack, language),
    );
    if (matchingLanguages.length > 0) {
      score += Math.min(matchingLanguages.length * 2, 4);
      directMatch = true;
    }

    const ageDays = (now.getTime() - postedAt(job)) / DAY_MS;
    if (ageDays <= RECENT_DAYS) {
      score += 3;
    } else if (ageDays <= RELEVANT_DAYS) {
      score += 1;
    }

    scored.push({
      job,
      score,
      directMatch,
      posted: postedAt(job),
    });
  }

  if (scored.length === 0) {
    return { jobs: [], isFallback: true, profileIncomplete };
  }

  scored.sort((a, b) => b.score - a.score || b.posted - a.posted);

  const hasDirectMatch = scored.some((entry) => entry.directMatch);

  // An empty or unusable profile cannot be "matched"; send the same curated
  // Global/newest selection instead of an empty digest.
  if (profileIncomplete || !hasDirectMatch) {
    const globalJobs = scored.filter((entry) => isGlobalJob(entry.job));
    const pool = globalJobs.length > 0 ? globalJobs : scored;

    const newest = [...pool]
      .sort((a, b) => b.posted - a.posted)
      .slice(0, FALLBACK_JOBS)
      .map((entry) => entry.job);

    return { jobs: newest, isFallback: true, profileIncomplete };
  }

  const top = scored.slice(0, MAX_DIGEST_JOBS).map((entry) => entry.job);

  return {
    jobs: top,
    isFallback: false,
    profileIncomplete,
  };
}

function looksLikeUsername(value: string, email: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;

  // Digits, underscores, and @ are the strongest username signals and cover
  // handles like "Abdelhadichenini0" or "john_doe".
  if (/[@\d_]/.test(trimmed)) return true;

  const compactName = trimmed.toLowerCase().replace(/[^a-z0-9]/g, "");
  const emailLocal =
    email.split("@")[0]?.toLowerCase().replace(/[^a-z0-9]/g, "") ?? "";

  // A single, all-lowercase token that merely repeats the email prefix is a
  // handle, not a display name. "John" and "John Doe" still pass.
  if (
    !/\s/.test(trimmed) &&
    trimmed === trimmed.toLowerCase() &&
    trimmed.length > 8 &&
    compactName === emailLocal
  ) {
    return true;
  }

  return !/[a-z]/i.test(trimmed);
}

export function getDigestFirstName(
  fullName: string | null | undefined,
  email: string,
): string {
  const name = fullName?.trim();

  if (name) {
    if (looksLikeUsername(name, email)) {
      return "there";
    }

    const first = name.split(/\s+/)[0];
    if (first) return first;
  }

  // With no display name, only use the email prefix when it reads like a
  // human name. Otherwise the greeting would expose a raw account handle.
  const local = email.split("@")[0]?.replace(/[._-]+/g, " ").trim();
  const first = local?.split(/\s+/)[0];

  if (first && /^[a-z][a-z'-]*$/i.test(first) && first.length > 1) {
    return first.charAt(0).toUpperCase() + first.slice(1);
  }

  return "there";
}

export async function loadDigestOpportunities(): Promise<
  WeeklyDigestOpportunity[]
> {
  return prisma.jobOffer.findMany({
    where: { slug: { not: null } },
    select: digestOpportunitySelect,
    orderBy: { createdAt: "desc" },
  });
}

export type WeeklyDigestRunSummary = {
  dryRun: boolean;
  considered: number;
  skippedDisabled: number;
  skippedRecent: number;
  eligible: number;
  wouldSend: number;
  sent: number;
  failed: number;
  fallback: number;
  batches: number;
  totalOpportunities: number;
  message: string;
};

type DigestRecipient = {
  userId: string;
  email: string;
  firstName: string;
  jobs: WeeklyDigestOpportunity[];
  isFallback: boolean;
};

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Builds and (unless `dryRun`) sends the weekly digest.
 *
 * Sending is batched through Resend's batch endpoint and `lastDigestSentAt` is
 * only stamped after a batch succeeds, so a failed batch is retried on the next
 * run instead of being silently skipped for six days.
 */
export async function runWeeklyDigest({
  dryRun = false,
  now = new Date(),
}: {
  dryRun?: boolean;
  now?: Date;
} = {}): Promise<WeeklyDigestRunSummary> {
  const cutoff = new Date(now.getTime() - SIX_DAYS_MS);

  const users = await prisma.user.findMany({
    where: { role: "EXPERT" },
    select: {
      id: true,
      email: true,
      weeklyDigestEnabled: true,
      lastDigestSentAt: true,
      expertProfile: { select: digestProfileSelect },
    },
    orderBy: { createdAt: "asc" },
  });

  let skippedDisabled = 0;
  let skippedRecent = 0;
  const eligible: typeof users = [];

  for (const user of users) {
    if (!user.weeklyDigestEnabled) {
      skippedDisabled += 1;
      continue;
    }
    if (user.lastDigestSentAt && user.lastDigestSentAt >= cutoff) {
      skippedRecent += 1;
      continue;
    }
    eligible.push(user);
  }

  const baseSummary = {
    dryRun,
    considered: users.length,
    skippedDisabled,
    skippedRecent,
    eligible: eligible.length,
    wouldSend: 0,
    sent: 0,
    failed: 0,
    fallback: 0,
    batches: 0,
    totalOpportunities: 0,
  };

  if (eligible.length === 0) {
    return {
      ...baseSummary,
      message: "No eligible experts need a digest right now.",
    };
  }

  const opportunities = await loadDigestOpportunities();

  if (opportunities.length === 0) {
    return {
      ...baseSummary,
      message: "No active opportunities are available, so no digest was sent.",
    };
  }

  const appliedRows = await prisma.appliedOpportunity.findMany({
    where: { userId: { in: eligible.map((user) => user.id) } },
    select: { userId: true, opportunityId: true },
  });

  const appliedByUser = new Map<string, Set<string>>();
  for (const row of appliedRows) {
    const current = appliedByUser.get(row.userId) ?? new Set<string>();
    current.add(row.opportunityId);
    appliedByUser.set(row.userId, current);
  }

  const recipients: DigestRecipient[] = [];

  for (const user of eligible) {
    const { jobs, isFallback } = matchWeeklyDigestOpportunities({
      profile: user.expertProfile,
      opportunities,
      appliedOpportunityIds: appliedByUser.get(user.id) ?? new Set<string>(),
      now,
    });

    if (jobs.length === 0) {
      continue;
    }

    recipients.push({
      userId: user.id,
      email: user.email,
      firstName: getDigestFirstName(user.expertProfile?.fullName, user.email),
      jobs,
      isFallback,
    });
  }

  const fallbackCount = recipients.filter(
    (recipient) => recipient.isFallback,
  ).length;

  if (dryRun) {
    return {
      ...baseSummary,
      wouldSend: recipients.length,
      fallback: fallbackCount,
      totalOpportunities: opportunities.length,
      message: `Dry run: ${recipients.length} expert${
        recipients.length === 1 ? "" : "s"
      } would receive a digest.`,
    };
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = formatResendFrom(process.env.RESEND_FROM_EMAIL);

  if (!apiKey || !from) {
    throw new Error(
      "Weekly digest sending is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL.",
    );
  }

  if (recipients.length === 0) {
    return {
      ...baseSummary,
      totalOpportunities: opportunities.length,
      message: "No experts had any opportunities to receive, so nothing was sent.",
    };
  }

  const resend = new Resend(apiKey);
  const batches = chunk(recipients, RESEND_BATCH_SIZE);
  let sent = 0;
  let failed = 0;
  let sentFallbacks = 0;

  for (let index = 0; index < batches.length; index += 1) {
    const batch = batches[index];

    const payload = batch.map((recipient) => {
      const unsubscribeUrl = `${getSiteUrl()}/api/unsubscribe?token=${encodeURIComponent(
        createUnsubscribeToken(recipient.userId),
      )}`;
      const { subject, html, text } = buildWeeklyDigestEmail({
        firstName: recipient.firstName,
        jobs: recipient.jobs,
        isFallback: recipient.isFallback,
        unsubscribeUrl,
      });

      return {
        from,
        to: recipient.email,
        subject,
        html,
        text,
        tags: [{ name: "campaign", value: "weekly_digest" }],
        headers: {
          "List-Unsubscribe": `<${unsubscribeUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      };
    });

    const { data, error } = await resend.batch.send(payload);

    if (error || !data) {
      failed += batch.length;
      console.error("[weekly-digest] batch failed:", error);
    } else {
      sent += batch.length;
      sentFallbacks += batch.filter(
        (recipient) => recipient.isFallback,
      ).length;

      await prisma.user.updateMany({
        where: { id: { in: batch.map((recipient) => recipient.userId) } },
        data: { lastDigestSentAt: now },
      });
    }

    if (index < batches.length - 1) {
      await sleep(RESEND_BATCH_DELAY_MS);
    }
  }

  return {
    ...baseSummary,
    wouldSend: recipients.length,
    sent,
    failed,
    fallback: sentFallbacks,
    batches: batches.length,
    totalOpportunities: opportunities.length,
    message:
      failed > 0
        ? `Sent ${sent} of ${recipients.length} digests. ${failed} failed — check the server logs.`
        : `Sent ${sent} weekly digest${sent === 1 ? "" : "s"}.`,
  };
}
