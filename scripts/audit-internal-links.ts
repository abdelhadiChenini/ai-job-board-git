import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { load, type CheerioAPI } from "cheerio";
import type { AnyNode, Element, Text } from "domhandler";
import { PrismaClient } from "@prisma/client";

function loadEnvFile(file: string) {
  try {
    const content = readFileSync(path.join(process.cwd(), file), "utf8");
    for (const line of content.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!m || process.env[m[1]]) continue;
      let value = m[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      process.env[m[1]] = value;
    }
  } catch {
    // ignore missing env file
  }
}
loadEnvFile(".env");

type PageKind = "blog" | "cms" | "static" | "opportunity" | "platform";
type PageRecord = { kind: PageKind; id: string; slug: string; title: string; url: string; content: string; indexable: boolean };
type LinkRef = { href: string; rawHref: string; anchorText: string; sourceUrl: string; sourceTitle: string };
type Candidate = { href: string; phrase: string; reason: string; kind: "blog" | "core" };
type Proposal = Candidate & { before: string; after: string };
type Replacement = { from: string; to: string; anchorText: string; reason: string; action: "replaced" | "unlinked" };

const APPLY = process.argv.includes("--apply");
const OPPORTUNITY_EXPIRED_AFTER_DAYS = 60;
const MAX_LINKS_PER_POST = 5;
const MIN_LINKS_PER_POST = 3;

const STATIC_PAGES: Array<{ url: string; title: string; indexable: boolean }> = [
  { url: "/", title: "Home", indexable: true },
  { url: "/opportunities", title: "Opportunities", indexable: true },
  { url: "/platforms", title: "Platforms", indexable: true },
  { url: "/blog", title: "Blog", indexable: true },
  { url: "/about", title: "About", indexable: true },
  { url: "/contact", title: "Contact", indexable: true },
  { url: "/faq", title: "FAQ", indexable: true },
  { url: "/pricing", title: "Pricing", indexable: true },
  { url: "/for-companies", title: "For Companies", indexable: true },
  { url: "/privacy", title: "Privacy Policy", indexable: true },
  { url: "/terms", title: "Terms of Service", indexable: true },
];

function normalizeInternalHref(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (value.startsWith("#") || value.startsWith("mailto:") || value.startsWith("tel:") || value.startsWith("javascript:")) return null;
  let url: URL;
  try {
    url = value.startsWith("http://") || value.startsWith("https://") ? new URL(value) : new URL(value, "https://ameelai.com");
  } catch {
    return null;
  }
  if (url.hostname !== "ameelai.com" && url.hostname !== "www.ameelai.com") return null;
  let pathname = url.pathname || "/";
  pathname = pathname.replace(/\/+$/, "") || "/";
  return pathname;
}

function isExpiredOpportunity(job: { datePosted: Date | null; createdAt: Date }): boolean {
  const postedAt = job.datePosted ?? job.createdAt;
  const expiresAt = new Date(postedAt.getTime() + OPPORTUNITY_EXPIRED_AFTER_DAYS * 24 * 60 * 60 * 1000);
  return Date.now() > expiresAt.getTime();
}

function extractInternalLinks($: CheerioAPI, sourceUrl: string, sourceTitle: string): LinkRef[] {
  const links: LinkRef[] = [];
  $("a[href]").each((_, el) => {
    const rawHref = String($(el).attr("href") ?? "");
    const href = normalizeInternalHref(rawHref);
    if (!href) return;
    links.push({ href, rawHref, anchorText: $(el).text().replace(/\s+/g, " ").trim(), sourceUrl, sourceTitle });
  });
  return links;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findParagraphTextMatch($: CheerioAPI, phrase: string): { node: Text; start: number; end: number } | null {
  const pattern = new RegExp(`\\b(${escapeRegExp(phrase)})\\b`, "i");
  for (const p of $("p, li").toArray()) {
    const textNodes: Text[] = [];
    const walk = (node: AnyNode) => {
      if (node.type === "text") {
        if ($(node as unknown as AnyNode).parents("a,code,pre,script,style,h1,h2,h3,h4,h5,h6").length > 0) return;
        textNodes.push(node as Text);
        return;
      }
      if (node.type === "tag") {
        const el = node as Element;
        const name = el.name.toLowerCase();
        if (["a", "code", "pre", "script", "style", "h1", "h2", "h3", "h4", "h5", "h6"].includes(name)) return;
        for (const child of el.children ?? []) walk(child);
      }
    };
    for (const child of (p as Element).children ?? []) walk(child);
    for (const node of textNodes) {
      const data = node.data ?? "";
      const match = data.match(pattern);
      if (!match || match.index === undefined) continue;
      return { node, start: match.index, end: match.index + match[1].length };
    }
  }
  return null;
}

function applyLink($: CheerioAPI, phrase: string, href: string): boolean {
  const pattern = new RegExp(`\\b(${escapeRegExp(phrase)})\\b`, "i");
  for (const p of $("p, li").toArray()) {
    const textNodes: Text[] = [];
    const walk = (node: AnyNode) => {
      if (node.type === "text") {
        if ($(node as unknown as AnyNode).parents("a,code,pre,script,style,h1,h2,h3,h4,h5,h6").length > 0) return;
        textNodes.push(node as Text);
        return;
      }
      if (node.type === "tag") {
        const el = node as Element;
        const name = el.name.toLowerCase();
        if (["a", "code", "pre", "script", "style", "h1", "h2", "h3", "h4", "h5", "h6"].includes(name)) return;
        for (const child of el.children ?? []) walk(child);
      }
    };
    for (const child of (p as Element).children ?? []) walk(child);
    for (const node of textNodes) {
      const data = node.data ?? "";
      const match = data.match(pattern);
      if (!match || match.index === undefined) continue;
      const start = match.index;
      const end = start + match[1].length;
      const before = data.slice(0, start);
      const middle = data.slice(start, end);
      const after = data.slice(end);
      $(node as unknown as AnyNode).replaceWith(`${before}<a href="${href}">${middle}</a>${after}`);
      return true;
    }
  }
  return false;
}

function fixBrokenLinks($: CheerioAPI, knownUrls: Set<string>, sourceUrl: string): Replacement[] {
  const replacements: Replacement[] = [];
  $("a[href]").each((_, el) => {
    const rawHref = String($(el).attr("href") ?? "");
    const normalized = normalizeInternalHref(rawHref);
    if (!normalized || knownUrls.has(normalized)) return;

    let to: string | null = null;
    let reason = "";
    if (normalized.startsWith("/opportunities/")) {
      to = "/opportunities";
      reason = "broken opportunity detail link -> opportunities index";
    } else if (normalized.startsWith("/blog/")) {
      to = "/blog";
      reason = "broken blog link -> blog index";
    } else if (normalized.startsWith("/platforms/")) {
      to = "/platforms";
      reason = "broken platform link -> platforms index";
    } else {
      return;
    }

    if (to === sourceUrl) return;
    const anchorText = $(el).text().replace(/\s+/g, " ").trim();
    const existingTo = new Set<string>();
    $("a[href]").each((__, a) => {
      const h = normalizeInternalHref(String($(a).attr("href") ?? ""));
      if (h) existingTo.add(h);
    });

    // Avoid creating a duplicate destination URL in the same post.
    if (existingTo.has(to)) {
      $(el).replaceWith($(el).html() ?? anchorText);
      replacements.push({ from: normalized, to, anchorText, reason: `${reason} (unlinked to avoid duplicate destination)`, action: "unlinked" });
      return;
    }

    $(el).attr("href", to);
    replacements.push({ from: normalized, to, anchorText, reason, action: "replaced" });
  });
  return replacements;
}

function coreCandidates(post: PageRecord): Candidate[] {
  const text = `${post.title} ${post.content}`.toLowerCase();
  const out: Candidate[] = [];
  const push = (href: string, phrase: string, reason: string) => out.push({ href, phrase, reason, kind: "core" });

  // /opportunities
  push("/opportunities", "remote AI training jobs", "core opportunities index");
  push("/opportunities", "remote AI jobs", "core opportunities index");
  push("/opportunities", "AI training jobs", "core opportunities index");
  push("/opportunities", "AI opportunities", "core opportunities index");
  push("/opportunities", "AI jobs", "core opportunities index");
  push("/opportunities", "remote opportunities", "core opportunities index");
  if (/annotation|label/.test(text)) {
    push("/opportunities", "data annotation jobs", "annotation opportunities");
    push("/opportunities", "data annotation work", "annotation opportunities");
    push("/opportunities", "annotation projects", "annotation opportunities");
  }
  if (/rlhf|feedback|evaluat/.test(text)) {
    push("/opportunities", "AI training projects", "training opportunities");
    push("/opportunities", "AI training work", "training opportunities");
  }
  if (/prompt/.test(text)) push("/opportunities", "prompt engineering roles", "prompt opportunities");
  if (/freelanc/.test(text)) push("/opportunities", "freelance AI projects", "freelance opportunities");
  if (/generalist/.test(text)) push("/opportunities", "AI generalist roles", "generalist opportunities");

  // /platforms
  push("/platforms", "AI training platforms", "platforms index");
  push("/platforms", "AI work platforms", "platforms index");
  push("/platforms", "AI feedback platforms", "platforms index");
  push("/platforms", "hiring platforms", "platforms index");
  push("/platforms", "AI platforms", "platforms index");
  return out;
}

function blogCrossLinkCandidates(post: PageRecord): Candidate[] {
  const out: Candidate[] = [];
  const add = (href: string, phrase: string, reason: string) => {
    if (href === post.url) return;
    out.push({ href, phrase, reason, kind: "blog" });
  };

  const rules: Array<{ target: string; phrases: string[]; reason: string }> = [
    { target: "/blog/what-is-rhlf", phrases: ["reinforcement learning from human feedback", "RLHF (Reinforcement Learning from Human Feedback)", "human feedback", "RLHF"], reason: "cross-link to RLHF guide" },
    { target: "/blog/what-is-data-annotation", phrases: ["data annotation work", "data annotation jobs", "data annotation", "data labeling", "labeling data", "annotating data"], reason: "cross-link to data annotation guide" },
    { target: "/blog/become-an-ai-generalist", phrases: ["AI generalist", "become an AI generalist", "prompt engineering", "prompt engineer"], reason: "cross-link to AI generalist guide" },
    { target: "/blog/what-is-ai-freelancing", phrases: ["AI freelancing", "freelance AI work", "freelance AI projects", "AI freelancer", "freelancing"], reason: "cross-link to AI freelancing guide" },
    { target: "/blog/top-ai-feedback-platforms", phrases: ["AI feedback platforms", "feedback platforms", "hiring platforms", "AI training platforms", "top platforms"], reason: "cross-link to feedback platforms guide" },
    { target: "/blog/remote-ai-training-jobs-no-experience", phrases: ["remote AI training jobs with no experience", "AI training jobs with no experience", "remote AI training jobs", "no experience", "entry-level AI training jobs"], reason: "cross-link to no-experience jobs guide" },
    { target: "/blog/are-remote-ai-training-jobs-legit", phrases: ["spot job scams", "job scams", "avoid scams", "legitimate AI training jobs", "legit remote AI jobs", "scams"], reason: "cross-link to scam-safety guide" },
    { target: "/blog/recruiters-ai-for-resume", phrases: ["use AI for your resume", "AI for your resume", "AI-generated resume", "resume and cover letter", "your resume"], reason: "cross-link to AI resume guide" },
  ];

  for (const rule of rules) {
    if (rule.target === post.url) continue;
    for (const phrase of rule.phrases) add(rule.target, phrase, rule.reason);
  }

  // Manual per-post boosts (natural phrases likely present)
  const manual: Record<string, Array<[string, string, string]>> = {
    "what-is-rhlf": [
      ["/blog/what-is-data-annotation", "data annotators", "RLHF relies on human-labeled data"],
      ["/blog/top-ai-feedback-platforms", "AI training", "AI training/feedback platforms context"],
      ["/blog/are-remote-ai-training-jobs-legit", "remote AI training jobs", "safety context for AI training jobs"],
      ["/blog/remote-ai-training-jobs-no-experience", "AI training jobs", "entry-level jobs context"],
    ],
    "top-ai-feedback-platforms": [
      ["/blog/what-is-rhlf", "human feedback", "feedback relates to RLHF"],
      ["/blog/what-is-data-annotation", "data annotation", "common platform task"],
      ["/blog/are-remote-ai-training-jobs-legit", "AI training work", "safety/legit context"],
      ["/blog/remote-ai-training-jobs-no-experience", "AI training jobs", "entry-level context"],
    ],
    "recruiters-ai-for-resume": [
      ["/blog/remote-ai-training-jobs-no-experience", "job search", "job search context"],
      ["/blog/are-remote-ai-training-jobs-legit", "job seekers", "safety context for job seekers"],
      ["/blog/become-an-ai-generalist", "AI tools", "AI skills/career context"],
      ["/blog/what-is-ai-freelancing", "AI work", "career path context"],
    ],
    "become-an-ai-generalist": [
      ["/blog/what-is-ai-freelancing", "AI freelancing", "related career path"],
      ["/blog/what-is-data-annotation", "data annotation", "generalist skill area"],
      ["/blog/what-is-rhlf", "human feedback", "generalist skill area"],
      ["/blog/top-ai-feedback-platforms", "platforms", "platform/tooling context"],
    ],
    "what-is-data-annotation": [
      ["/blog/what-is-rhlf", "human feedback", "annotation supports RLHF"],
      ["/blog/remote-ai-training-jobs-no-experience", "remote AI training jobs", "entry-level annotation jobs"],
      ["/blog/are-remote-ai-training-jobs-legit", "scams", "safety context"],
      ["/blog/top-ai-feedback-platforms", "platforms", "where annotation work is found"],
    ],
    "what-is-ai-freelancing": [
      ["/blog/become-an-ai-generalist", "AI generalist", "related freelance skillset"],
      ["/blog/recruiters-ai-for-resume", "resume", "application context"],
      ["/blog/top-ai-feedback-platforms", "hiring platforms", "where to find work"],
      ["/blog/are-remote-ai-training-jobs-legit", "scams", "safety context"],
    ],
    "are-remote-ai-training-jobs-legit": [
      ["/blog/remote-ai-training-jobs-no-experience", "remote AI training jobs", "related jobs guide"],
      ["/blog/top-ai-feedback-platforms", "platforms", "legit platforms context"],
      ["/blog/what-is-data-annotation", "data annotation", "common legit task type"],
      ["/blog/what-is-rhlf", "RLHF", "common legit task type"],
    ],
    "remote-ai-training-jobs-no-experience": [
      ["/blog/are-remote-ai-training-jobs-legit", "scams", "safety context"],
      ["/blog/what-is-data-annotation", "data annotation", "common entry task"],
      ["/blog/top-ai-feedback-platforms", "hiring platforms", "where to apply"],
      ["/blog/what-is-rhlf", "human feedback", "task type context"],
    ],
  };
  for (const [href, phrase, reason] of manual[post.slug] ?? []) add(href, phrase, reason);
  return out;
}

function proposeForPost(post: PageRecord, knownUrls: Set<string>) {
  const $ = load(post.content || "", { decodeEntities: false });

  // Phase A: fix broken internal links in place.
  const replacements = fixBrokenLinks($, knownUrls, post.url);

  const existingInternal = extractInternalLinks($, post.url, post.title);
  const usedHrefs = new Set<string>(existingInternal.map((l) => l.href));
  usedHrefs.add(post.url); // never self-link

  const blogCandidates = blogCrossLinkCandidates(post);
  const core = coreCandidates(post);
  const proposals: Proposal[] = [];

  const tryApply = (candidate: Candidate): boolean => {
    if (proposals.length >= MAX_LINKS_PER_POST) return false;
    if (usedHrefs.has(candidate.href) || candidate.href === post.url) return false;
    const $probe = load($.html() ?? "", { decodeEntities: false });
    const match = findParagraphTextMatch($probe, candidate.phrase);
    if (!match) return false;
    const data = match.node.data ?? "";
    const before = data.slice(Math.max(0, match.start - 35), match.start).replace(/\s+/g, " ");
    const anchor = data.slice(match.start, match.end);
    const after = data.slice(match.end, match.end + 35).replace(/\s+/g, " ");
    const applied = applyLink($, candidate.phrase, candidate.href);
    if (!applied) return false;
    usedHrefs.add(candidate.href);
    proposals.push({ ...candidate, phrase: anchor, before: `...${before}`, after: `${after}...` });
    return true;
  };

  // 1) At least 2 blog cross-links where possible.
  let blogAdded = 0;
  for (const c of blogCandidates) {
    if (blogAdded >= 2) break;
    if (tryApply(c)) blogAdded += 1;
  }

  // 2) Add core /opportunities and /platforms where natural.
  if (!usedHrefs.has("/opportunities")) {
    for (const c of core.filter((x) => x.href === "/opportunities")) if (tryApply(c)) break;
  }
  if (!usedHrefs.has("/platforms")) {
    for (const c of core.filter((x) => x.href === "/platforms")) if (tryApply(c)) break;
  }
  // 3) Fill remaining slots to reach at least MIN_LINKS_PER_POST when natural (prefer blog, then core).
  for (const c of [...blogCandidates, ...core]) {
    if (proposals.length >= MAX_LINKS_PER_POST) break;
    tryApply(c);
  }
  // 4) If still under min, try remaining core/blog again (no-op due to usedHrefs, but keeps logic explicit).

  const updatedHtml = $("body").html() ?? post.content;
  return { proposals, replacements, updatedHtml, existingInternal };
}

function printTable(rows: Array<Record<string, string | number>>) {
  if (rows.length === 0) { console.log("(none)"); return; }
  const keys = Object.keys(rows[0]);
  const widths = Object.fromEntries(keys.map((k) => [k, Math.max(k.length, ...rows.map((r) => String(r[k] ?? "").length))])) as Record<string, number>;
  const line = (row: Record<string, string | number>) => keys.map((k) => String(row[k] ?? "").padEnd(widths[k])).join(" | ");
  console.log(line(Object.fromEntries(keys.map((k) => [k, k]))));
  console.log(keys.map((k) => "-".repeat(widths[k])).join("-+-"));
  for (const row of rows) console.log(line(row));
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const [blogPosts, cmsPages, opportunities, platforms] = await Promise.all([
      prisma.blogPost.findMany({ where: { published: true }, select: { id: true, slug: true, title: true, content: true, excerpt: true }, orderBy: { publishedAt: "desc" } }),
      prisma.page.findMany({ select: { id: true, slug: true, title: true, content: true }, orderBy: { slug: "asc" } }),
      prisma.jobOffer.findMany({ where: { slug: { not: null } }, select: { id: true, slug: true, title: true, datePosted: true, createdAt: true, category: true }, orderBy: { createdAt: "desc" } }),
      prisma.aIPlatform.findMany({ select: { id: true, slug: true, name: true }, orderBy: { name: "asc" } }),
    ]);

    const activeOpportunities = opportunities.filter((o) => !isExpiredOpportunity(o) && o.slug);
    const expiredOpportunityCount = opportunities.length - activeOpportunities.length;

    const blogRecords: PageRecord[] = blogPosts.map((p) => ({ kind: "blog", id: p.id, slug: p.slug, title: p.title, url: `/blog/${p.slug}`, content: p.content, indexable: true }));
    const cmsRecords: PageRecord[] = cmsPages.map((p) => ({ kind: "cms", id: p.id, slug: p.slug, title: p.title, url: `/${p.slug}`, content: p.content, indexable: true }));
    const opportunityRecords: PageRecord[] = activeOpportunities.map((o) => ({ kind: "opportunity", id: o.id, slug: o.slug!, title: o.title, url: `/opportunities/${o.slug}`, content: "", indexable: true }));

    const knownUrls = new Set<string>([
      ...STATIC_PAGES.map((p) => p.url),
      ...blogRecords.map((p) => p.url),
      ...cmsRecords.map((p) => p.url),
      ...opportunityRecords.map((p) => p.url),
    ]);

    const allSourcePages = [...blogRecords, ...cmsRecords];
    const allInternalLinks: LinkRef[] = [];
    const perSource = new Map<string, LinkRef[]>();
    for (const page of allSourcePages) {
      const $ = load(page.content || "", { decodeEntities: false });
      const links = extractInternalLinks($, page.url, page.title);
      perSource.set(page.url, links);
      allInternalLinks.push(...links);
    }

    const inboundCount = new Map<string, number>();
    for (const url of knownUrls) inboundCount.set(url, 0);
    for (const link of allInternalLinks) inboundCount.set(link.href, (inboundCount.get(link.href) ?? 0) + 1);
    const broken = allInternalLinks.filter((l) => !knownUrls.has(l.href));

    console.log("=== INTERNAL LINK AUDIT (dry-run) ===");
    console.log(`Mode: ${APPLY ? "APPLY" : "DRY-RUN"}`);
    console.log(`Published blog posts: ${blogRecords.length}`);
    console.log(`CMS pages: ${cmsRecords.length}`);
    console.log(`Active opportunities (non-expired, with slug): ${opportunityRecords.length}`);
    console.log(`Expired/skipped opportunities: ${expiredOpportunityCount}`);
    console.log(`Platforms (no detail page): ${platforms.length}`);
    console.log(`Known indexable URLs: ${knownUrls.size}`);
    console.log("");

    console.log("## Blog post link counts (before proposed changes)");
    printTable(blogRecords.map((p) => {
      const outbound = (perSource.get(p.url) ?? []).filter((l) => l.href.startsWith("/")).length;
      const inbound = inboundCount.get(p.url) ?? 0;
      return { slug: p.slug, outbound_internal: outbound, inbound_internal: inbound, orphan: inbound === 0 ? "YES" : "no" };
    }));
    console.log("");

    console.log("## Broken internal links (before fixes)");
    if (broken.length === 0) console.log("- (none)");
    else printTable(broken.map((b) => ({ source: b.sourceUrl, href: b.rawHref, normalized: b.href, anchor: b.anchorText.slice(0, 70) })));
    console.log("");

    console.log("## Proposed link map per blog post");
    const backups: Array<{ id: string; slug: string; title: string; url: string; before: string; after: string; proposals: Proposal[]; replacements: Replacement[] }> = [];

    for (const post of blogRecords) {
      const { proposals, replacements, updatedHtml, existingInternal } = proposeForPost(post, knownUrls);
      console.log(`\n### ${post.title}`);
      console.log(`URL: ${post.url}`);
      console.log(`Existing internal links (${existingInternal.length}):`);
      if (existingInternal.length === 0) console.log("  - (none)");
      for (const l of existingInternal) console.log(`  - [${l.anchorText || "(no text)"}](${l.href})`);

      console.log(`Broken-link fixes (${replacements.length}):`);
      if (replacements.length === 0) console.log("  - (none)");
      for (const r of replacements) console.log(`  - ${r.action.toUpperCase()} [${r.anchorText}] ${r.from} -> ${r.to} (${r.reason})`);

      console.log(`New contextual links (${proposals.length}):`);
      if (proposals.length === 0) console.log("  - (none found by safe phrase matcher)");
      for (const p of proposals) {
        console.log(`  - ADD [${p.phrase}](${p.href})`);
        console.log(`    reason: ${p.reason}`);
        console.log(`    context: ${p.before}${p.phrase}${p.after}`);
      }

      const totalAfter = new Set<string>([
        ...existingInternal.map((l) => l.href).filter((h) => !replacements.some((r) => r.from === h)),
        ...replacements.filter((r) => r.action === "replaced").map((r) => r.to),
        ...proposals.map((p) => p.href),
      ].filter((h) => h !== post.url));
      console.log(`Total unique internal destinations after changes: ${totalAfter.size}`);

      if (proposals.length + replacements.length === 0) console.log("  (no content changes)");
      else backups.push({ id: post.id, slug: post.slug, title: post.title, url: post.url, before: post.content, after: updatedHtml, proposals, replacements });

      if (totalAfter.size < MIN_LINKS_PER_POST) console.log(`  WARNING: only ${totalAfter.size} unique internal links after changes (target ${MIN_LINKS_PER_POST}-${MAX_LINKS_PER_POST}).`);
    }

    console.log("");
    console.log(`Posts with proposed content changes: ${backups.length}`);
    console.log(`Total broken-link fixes: ${backups.reduce((n, b) => n + b.replacements.length, 0)}`);
    console.log(`Total new links: ${backups.reduce((n, b) => n + b.proposals.length, 0)}`);

    if (!APPLY) { console.log("\nDry-run only. Re-run with --apply to write changes."); return; }
    if (backups.length === 0) { console.log("\nNo changes to apply."); return; }

    const ts = new Date().toISOString().replace(/[:.]/g, "-");
    const backupDir = path.join(process.cwd(), "backups");
    mkdirSync(backupDir, { recursive: true });
    const backupPath = path.join(backupDir, `blog-links-backup-${ts}.json`);
    writeFileSync(backupPath, JSON.stringify(backups.map((b) => ({ id: b.id, slug: b.slug, title: b.title, url: b.url, content: b.before })), null, 2), "utf8");
    console.log(`\nBackup written: ${backupPath}`);

    for (const b of backups) {
      await prisma.blogPost.update({ where: { id: b.id }, data: { content: b.after } });
      console.log(`Updated: ${b.url} (fixes: ${b.replacements.length}, new links: ${b.proposals.length})`);
    }
    console.log("Apply complete.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
