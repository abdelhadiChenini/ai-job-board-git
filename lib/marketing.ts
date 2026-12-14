import { prisma } from "@/lib/prisma";
import { calculateCompleteness } from "@/lib/completeness";
import type { Audience } from "@/lib/audiences";

/**
 * Shared segmentation + audience definition for the admin bulk-email campaigns.
 *
 * The admin stat card and the bulk-send route both build on the helpers here so
 * the advertised recipient count can never drift from who actually receives the
 * campaign.
 */

const RESEND_DISPLAY_NAME = "Ameel AI";

/**
 * Resend accepts either a bare address or a full `"Name <address>"` string.
 * Every campaign should show a human sender name, so bare addresses get the
 * brand wrapped around them while already-formatted senders pass through
 * unchanged.
 */
export function formatResendFrom(
  value: string | null | undefined,
): string | null {
  const raw = value?.trim();
  if (!raw) return null;

  return /<[^>]+>/.test(raw) ? raw : `${RESEND_DISPLAY_NAME} <${raw}>`;
}

export type IncompleteProfile = {
  bio: string | null;
  skills: unknown;
  hourlyRate: string | null;
  country: string | null;
  stateRegion: string | null;
  languages: string | null;
  education: string | null;
};

export {
  AUDIENCES,
  AUDIENCE_LABELS,
  DEFAULT_AUDIENCE,
  parseAudience,
  type Audience,
} from "@/lib/audiences";

function isIncomplete(profile: IncompleteProfile | null): boolean {
  // A missing profile scores 0 inside `calculateCompleteness`, so this also
  // covers experts who never created one.
  return calculateCompleteness(profile) < 100;
}

/**
 * Experts who have not opted out of marketing email. Registration always creates
 * a profile with `emailUpdates` defaulting to true, so accounts without one are
 * treated as opted in.
 *
 * The opt-out filter applies to every segment, not just the incomplete one —
 * consent to hear from us does not disappear because a profile got finished.
 */
const recipientWhere = {
  role: "EXPERT" as const,
  OR: [
    { expertProfile: null },
    { expertProfile: { emailUpdates: true } },
  ],
};

type ExpertRow = {
  id: string;
  email: string;
  expertProfile: {
    bio: string | null;
    skills: unknown;
    hourlyRate: string | null;
    country: string | null;
    stateRegion: string | null;
    languages: string | null;
    education: string | null;
  } | null;
};

function matchesAudience(user: ExpertRow, audience: Audience): boolean {
  if (audience === "all") return true;

  const incomplete = isIncomplete({
    bio: user.expertProfile?.bio ?? null,
    skills: user.expertProfile?.skills ?? null,
    hourlyRate: user.expertProfile?.hourlyRate ?? null,
    country: user.expertProfile?.country ?? null,
    stateRegion: user.expertProfile?.stateRegion ?? null,
    languages: user.expertProfile?.languages ?? null,
    education: user.expertProfile?.education ?? null,
  });

  return audience === "incomplete" ? incomplete : !incomplete;
}

async function loadExperts(): Promise<ExpertRow[]> {
  return prisma.user.findMany({
    where: recipientWhere,
    select: {
      id: true,
      email: true,
      expertProfile: {
        select: {
          bio: true,
          skills: true,
          hourlyRate: true,
          country: true,
          stateRegion: true,
          languages: true,
          education: true,
        },
      },
    },
  });
}

export async function findAudienceRecipients(audience: Audience): Promise<ExpertRow[]> {
  const users = await loadExperts();
  return users.filter((user) => matchesAudience(user, audience));
}

/**
 * All segment sizes in one pass, so switching the dropdown in the admin UI does
 * not require a round trip and the three numbers stay consistent with each
 * other.
 */
export async function countAllAudiences(): Promise<Record<Audience, number>> {
  const users = await loadExperts();

  const counts: Record<Audience, number> = {
    incomplete: 0,
    completed: 0,
    all: users.length,
  };

  for (const user of users) {
    counts[matchesAudience(user, "incomplete") ? "incomplete" : "completed"] += 1;
  }

  return counts;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const LINKED_LABEL_STYLE =
  "color: #2563eb; text-decoration: underline; font-weight: 500;";
const LINKED_URL_STYLE =
  "color: #2563eb; text-decoration: underline; word-break: break-all;";

const INLINE_LINK_PATTERN =
  /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s<]+/gi;
const BULLET_PATTERN = /^\s*[-*]\s+(.*)$/;
const HTML_ENTITY_AT_END = /&(?:amp|lt|gt|quot|#39);$/;

function trimTrailingUrlJunk(value: string): string {
  let result = value.replace(/(?:&gt;|&lt;)+$/, "");
  result = result.replace(/[.,!?)\]}]+$/, "");
  if (result.endsWith(";") && !HTML_ENTITY_AT_END.test(result)) {
    result = result.slice(0, -1);
  }
  return result;
}

/** Escapes admin copy, then renders links, lists and line breaks as safe HTML. */
function formatInline(messageLine: string): string {
  return escapeHtml(messageLine).replace(
    INLINE_LINK_PATTERN,
    (match, label: string | undefined, href: string | undefined) => {
      if (label && href) {
        return `<a href="${href}" target="_blank" rel="noopener noreferrer" style="${LINKED_LABEL_STYLE}">${label}</a>`;
      }
      const url = trimTrailingUrlJunk(match);
      const trailing = match.slice(url.length);
      return `<a href="${url}" target="_blank" rel="noopener noreferrer" style="${LINKED_URL_STYLE}">${url}</a>${trailing}`;
    },
  );
}

function renderMessage(message: string): string {
  const blocks: string[] = [];
  let paragraphLines: string[] = [];
  let bulletItems: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    blocks.push(
      `<p style="margin: 0 0 14px 0; line-height: 1.6;">${paragraphLines
        .map(formatInline)
        .join("<br />")}</p>`,
    );
    paragraphLines = [];
  };

  const flushList = () => {
    if (bulletItems.length === 0) return;
    const items = bulletItems
      .map((item) => `<li style="margin: 0 0 4px 0;">${formatInline(item)}</li>`)
      .join("");
    blocks.push(
      `<ul style="margin: 0 0 14px 0; padding-left: 22px; line-height: 1.6;">${items}</ul>`,
    );
    bulletItems = [];
  };

  for (const line of message.split(/\r?\n/)) {
    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }

    const bullet = line.match(BULLET_PATTERN);
    if (bullet) {
      flushParagraph();
      bulletItems.push(bullet[1]);
    } else {
      flushList();
      paragraphLines.push(line.trim());
    }
  }

  flushParagraph();
  flushList();

  return blocks.join("\n          ");
}

/**
 * Renders an admin-authored broadcast email.
 *
 * There is deliberately no campaign shell here: the subject and the message are
 * the only content the admin supplies. Links become real anchors so Resend can
 * track clicks, bullet lines become compact lists, and the original plain text
 * is kept for the text part. No per-segment headings or CTAs are injected.
 */
export function buildBroadcastEmail({
  subject,
  message,
}: {
  subject: string;
  message: string;
}) {
  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f9;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
            <tr>
              <td style="padding:28px 32px;font-size:16px;color:#334155;">
                ${renderMessage(message)}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = message.trim();

  return { html, text };
}