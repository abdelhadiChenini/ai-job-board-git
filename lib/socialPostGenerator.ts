export type SocialPostInput = {
  id: string;
  title: string;
  company: string;
  aiLabName?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  currency?: string | null;
  region?: string | null;
  category?: string | null;
  tags?: string[];
  description?: string | null;
  url: string;
};

export type SocialPostResult = {
  templateId: string;
  templateLabel: string;
  linkedinText: string;
  xText: string;
};

type TemplateDef = {
  id: string;
  label: string;
  build: (ctx: TemplateContext) => { linkedin: string; x: string };
};

type TemplateContext = {
  title: string;
  company: string;
  pay: string;
  location: string;
  snippet: string;
  category: string;
  tags: string[];
  url: string;
  hashtagsLinkedIn: string;
  hashtagsX: string;
  skillPhrase: string;
};

const TEMPLATE_IDS = [
  "question_hook",
  "pay_remote",
  "skill_callout",
  "quick_breakdown",
  "conversational_tip",
  "short_direct",
  "momentum",
  "insider",
] as const;

export const SOCIAL_TEMPLATE_OPTIONS = [
  { id: "question_hook", label: "Question hook" },
  { id: "pay_remote", label: "Pay & remote highlight" },
  { id: "skill_callout", label: "Skill callout" },
  { id: "quick_breakdown", label: "Quick breakdown" },
  { id: "conversational_tip", label: "Conversational tip" },
  { id: "short_direct", label: "Short direct" },
  { id: "momentum", label: "Momentum" },
  { id: "insider", label: "Insider angle" },
] as const;

function stripHtml(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&hellip;/gi, "...")
    .replace(/&mdash;|&ndash;/gi, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function firstSentence(text: string, maxLen = 140): string {
  const clean = stripHtml(text);
  if (!clean) return "";
  const match = clean.match(/(.+?[.!?])(\s|$)/);
  let sentence = (match ? match[1] : clean).trim();
  if (sentence.length > maxLen) {
    sentence = sentence.slice(0, maxLen - 1).trimEnd();
    // avoid cutting mid-word too awkwardly
    const lastSpace = sentence.lastIndexOf(" ");
    if (lastSpace > 60) sentence = sentence.slice(0, lastSpace);
    sentence = `${sentence}...`;
  }
  return sentence;
}

function formatPay(
  currency: string | null | undefined,
  min: number | null | undefined,
  max: number | null | undefined,
): string {
  const cur = (currency || "USD").toUpperCase();
  const sym = cur === "USD" ? "$" : cur === "EUR" ? "EUR " : cur === "GBP" ? "GBP " : `${cur} `;
  if (min != null && max != null) return `${sym}${min}-${max}/hr`;
  if (min != null) return `from ${sym}${min}/hr`;
  if (max != null) return `up to ${sym}${max}/hr`;
  return "";
}

function normalizeLocation(region: string | null | undefined): string {
  const r = (region || "").trim();
  if (!r) return "Remote";
  if (/global|worldwide|anywhere/i.test(r)) return "Remote (global)";
  if (/remote/i.test(r)) return r;
  return r;
}

function hashString(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) {
    h = (h * 31 + value.charCodeAt(i)) >>> 0;
  }
  return h;
}

function titleCaseTag(tag: string): string {
  return tag
    .replace(/[^a-zA-Z0-9+#.\s-]/g, " ")
    .trim()
    .split(/[\s/-]+/)
    .filter(Boolean)
    .map((part) => {
      if (/^[A-Z0-9+#.]{2,}$/.test(part)) return part;
      return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
    })
    .join("");
}

function unique<T>(items: T[]): T[] {
  const seen = new Set<T>();
  const out: T[] = [];
  for (const item of items) {
    if (seen.has(item)) continue;
    seen.add(item);
    out.push(item);
  }
  return out;
}

const CATEGORY_HASHTAGS: Record<string, string[]> = {
  annotation: ["#DataAnnotation", "#AITraining", "#MLJobs"],
  "data annotation": ["#DataAnnotation", "#AITraining", "#MLJobs"],
  labeling: ["#DataLabeling", "#AITraining", "#MLJobs"],
  "data labeling": ["#DataLabeling", "#AITraining", "#MLJobs"],
  linguistics: ["#Linguistics", "#LanguageAI", "#NLP"],
  language: ["#LanguageAI", "#Linguistics", "#NLP"],
  translation: ["#Translation", "#LanguageJobs", "#Localization"],
  coding: ["#CodingJobs", "#AITraining", "#SoftwareEngineering"],
  programming: ["#Programming", "#AITraining", "#TechJobs"],
  "software engineering": ["#SoftwareEngineering", "#CodingJobs", "#AITraining"],
  writing: ["#AIWriting", "#ContentJobs", "#RemoteWork"],
  "content writing": ["#ContentWriting", "#AIWriting", "#RemoteWork"],
  video: ["#VideoEditing", "#CreativeJobs", "#AITraining"],
  "video editing": ["#VideoEditing", "#CreativeJobs", "#RemoteWork"],
  audio: ["#AudioJobs", "#AITraining", "#RemoteWork"],
  image: ["#ImageAnnotation", "#ComputerVision", "#AITraining"],
  "image annotation": ["#ImageAnnotation", "#ComputerVision", "#AITraining"],
  math: ["#MathJobs", "#AITraining", "#STEMJobs"],
  science: ["#ScienceJobs", "#AITraining", "#STEMJobs"],
  research: ["#AIResearch", "#ResearchJobs", "#MachineLearning"],
  evaluation: ["#AIEvaluation", "#LLM", "#AITraining"],
  rlhf: ["#RLHF", "#LLM", "#AITraining"],
  "quality assurance": ["#QualityAssurance", "#AITraining", "#RemoteWork"],
  qa: ["#QualityAssurance", "#AITraining", "#RemoteWork"],
};

const TAG_KEYWORD_HASHTAGS: Array<{ pattern: RegExp; tag: string }> = [
  { pattern: /\bpython\b/i, tag: "#Python" },
  { pattern: /\bjavascript|typescript\b/i, tag: "#JavaScript" },
  { pattern: /\bjava\b/i, tag: "#Java" },
  { pattern: /\bc\+\+|cpp\b/i, tag: "#CPP" },
  { pattern: /\brust\b/i, tag: "#Rust" },
  { pattern: /\bsql\b/i, tag: "#SQL" },
  { pattern: /\breact\b/i, tag: "#React" },
  { pattern: /\bnode\b/i, tag: "#NodeJS" },
  { pattern: /\bllm|large language model\b/i, tag: "#LLM" },
  { pattern: /\bcomputer vision|cv\b/i, tag: "#ComputerVision" },
  { pattern: /\bnlp\b/i, tag: "#NLP" },
  { pattern: /\bvideo\b/i, tag: "#VideoEditing" },
  { pattern: /\baudio|voice\b/i, tag: "#AudioAI" },
  { pattern: /\bimage|vision\b/i, tag: "#ComputerVision" },
  { pattern: /\bmath|mathematics\b/i, tag: "#MathJobs" },
  { pattern: /\bphysics\b/i, tag: "#Physics" },
  { pattern: /\bchemistry\b/i, tag: "#Chemistry" },
  { pattern: /\bbiology\b/i, tag: "#Biology" },
  { pattern: /\bspanish\b/i, tag: "#Spanish" },
  { pattern: /\bfrench\b/i, tag: "#French" },
  { pattern: /\bgerman\b/i, tag: "#German" },
  { pattern: /\barabic\b/i, tag: "#Arabic" },
  { pattern: /\bchinese|mandarin\b/i, tag: "#Chinese" },
  { pattern: /\bjapanese\b/i, tag: "#Japanese" },
  { pattern: /\bkorean\b/i, tag: "#Korean" },
  { pattern: /\bportuguese\b/i, tag: "#Portuguese" },
  { pattern: /\bhindi\b/i, tag: "#Hindi" },
  { pattern: /\bitalian\b/i, tag: "#Italian" },
  { pattern: /\brussian\b/i, tag: "#Russian" },
  { pattern: /\btranslation\b/i, tag: "#Translation" },
  { pattern: /\bannotation\b/i, tag: "#DataAnnotation" },
  { pattern: /\blabel(ing)?\b/i, tag: "#DataLabeling" },
  { pattern: /\bqa|quality\b/i, tag: "#QualityAssurance" },
  { pattern: /\bremote\b/i, tag: "#RemoteWork" },
];

function pickCategoryHashtags(category: string | null | undefined): string[] {
  const key = (category || "").trim().toLowerCase();
  if (!key) return [];
  if (CATEGORY_HASHTAGS[key]) return CATEGORY_HASHTAGS[key];
  for (const [name, tags] of Object.entries(CATEGORY_HASHTAGS)) {
    if (key.includes(name) || name.includes(key)) return tags;
  }
  return [];
}

function buildHashtags(input: SocialPostInput): { linkedin: string[]; x: string[] } {
  const tags: string[] = [];
  const catTags = pickCategoryHashtags(input.category);
  tags.push(...catTags);

  const haystack = [input.title, input.category || "", ...(input.tags || []), input.aiLabName || ""].join(" ");
  for (const rule of TAG_KEYWORD_HASHTAGS) {
    if (rule.pattern.test(haystack)) tags.push(rule.tag);
  }

  // Add one cleaned tag from explicit tags if useful and short
  for (const raw of input.tags || []) {
    const cleaned = titleCaseTag(raw);
    if (!cleaned || cleaned.length > 24) continue;
    const hashed = `#${cleaned}`;
    if (hashed.length <= 26) tags.push(hashed);
  }

  // Always include a broad discoverability tag last, but only if we have room/need it.
  tags.push("#RemoteJobs");

  const linkedIn = unique(tags).slice(0, 4);
  // For X keep it tight and relevant: prefer category/skill over generic.
  const x = unique(tags.filter((t) => t !== "#RemoteJobs")).slice(0, 2);
  return { linkedin: linkedIn, x: x.length > 0 ? x : linkedIn.slice(0, 1) };
}

function skillPhrase(input: SocialPostInput): string {
  const tags = (input.tags || []).filter(Boolean).slice(0, 2);
  if (tags.length > 0) return tags.join(" / ");
  if (input.category) return input.category;
  return "AI";
}

function buildContext(input: SocialPostInput): TemplateContext {
  const pay = formatPay(input.currency, input.salaryMin, input.salaryMax);
  const location = normalizeLocation(input.region);
  const snippet = firstSentence(input.description || "", 140);
  const tags = (input.tags || []).filter((t): t is string => typeof t === "string" && t.trim().length > 0);
  const hashtags = buildHashtags({ ...input, tags });
  return {
    title: input.title.trim(),
    company: (input.company || input.aiLabName || "A hiring team").trim(),
    pay,
    location,
    snippet,
    category: (input.category || "").trim(),
    tags,
    url: input.url,
    hashtagsLinkedIn: hashtags.linkedin.join(" "),
    hashtagsX: hashtags.x.join(" "),
    skillPhrase: skillPhrase({ ...input, tags }),
  };
}

function clampForX(text: string, max = 260): string {
  if (text.length <= max) return text;
  // Trim at a word boundary and drop trailing punctuation/space clutter.
  let cut = text.slice(0, max - 1).trimEnd();
  const lastSpace = cut.lastIndexOf(" ");
  if (lastSpace > 80) cut = cut.slice(0, lastSpace);
  return `${cut.trimEnd()}...`;
}

function buildX(body: string, url: string, hashtags: string): string {
  const suffix = hashtags ? `\n${url}\n${hashtags}` : `\n${url}`;
  const budget = 260 - suffix.length;
  let main = body.trim();
  if (main.length > budget) {
    main = clampForX(main, Math.max(40, budget));
  }
  return `${main}${suffix}`.trim();
}

const TEMPLATES: TemplateDef[] = [
  {
    id: "question_hook",
    label: "Question hook",
    build: (c) => {
      const payLine = c.pay ? `Pay: ${c.pay}.` : `Location: ${c.location}.`;
      const linkedin = [
        `Looking for your next ${c.skillPhrase} role?`,
        `${c.company} is hiring a ${c.title}${c.pay ? ` (${c.pay})` : ""}. ${c.location}.`,
        c.snippet ? c.snippet : `Worth a look if this matches your background.`,
        `Details & apply: ${c.url}`,
        c.hashtagsLinkedIn,
      ].filter(Boolean).join("\n");
      const xBody = `Hiring: ${c.title} at ${c.company}. ${payLine} ${c.location}.`;
      return { linkedin, x: buildX(xBody, c.url, c.hashtagsX) };
    },
  },
  {
    id: "pay_remote",
    label: "Pay & remote highlight",
    build: (c) => {
      const payLine = c.pay ? `${c.pay}` : "Competitive pay";
      const linkedin = [
        `${payLine} · ${c.location}`,
        `${c.company} is looking for a ${c.title}.`,
        c.snippet || `Solid option if you want flexible, real-world AI work.`,
        `Apply here: ${c.url}`,
        c.hashtagsLinkedIn,
      ].join("\n");
      const xBody = `${c.title} @ ${c.company} — ${payLine}, ${c.location}.`;
      return { linkedin, x: buildX(xBody, c.url, c.hashtagsX) };
    },
  },
  {
    id: "skill_callout",
    label: "Skill callout",
    build: (c) => {
      const linkedin = [
        `If ${c.skillPhrase} is your lane, this one's for you.`,
        `${c.title} at ${c.company}${c.pay ? ` — ${c.pay}` : ""}.`,
        c.snippet || `Remote-friendly role with hands-on work that actually ships.`,
        `More info: ${c.url}`,
        c.hashtagsLinkedIn,
      ].join("\n");
      const xBody = `${c.skillPhrase} folks: ${c.company} is hiring a ${c.title}${c.pay ? ` (${c.pay})` : ""}.`;
      return { linkedin, x: buildX(xBody, c.url, c.hashtagsX) };
    },
  },
  {
    id: "quick_breakdown",
    label: "Quick breakdown",
    build: (c) => {
      const linkedin = [
        `New opening: ${c.title}`,
        `Team: ${c.company}\nWhere: ${c.location}${c.pay ? `\nPay: ${c.pay}` : ""}`,
        c.snippet || `Good fit for people who like practical AI work with clear scope.`,
        `Link: ${c.url}`,
        c.hashtagsLinkedIn,
      ].join("\n");
      const xBody = `${c.title} (${c.company}). ${c.location}${c.pay ? ` · ${c.pay}` : ""}.`;
      return { linkedin, x: buildX(xBody, c.url, c.hashtagsX) };
    },
  },
  {
    id: "conversational_tip",
    label: "Conversational tip",
    build: (c) => {
      const linkedin = [
        `A nice one to bookmark: ${c.company} is hiring a ${c.title}.`,
        c.snippet || `The kind of role where your domain knowledge actually matters.`,
        `${c.location}${c.pay ? ` · ${c.pay}` : ""}. Apply here: ${c.url}`,
        c.hashtagsLinkedIn,
      ].join("\n");
      const xBody = `Worth a look: ${c.title} at ${c.company}. ${c.location}${c.pay ? `, ${c.pay}` : ""}.`;
      return { linkedin, x: buildX(xBody, c.url, c.hashtagsX) };
    },
  },
  {
    id: "short_direct",
    label: "Short direct",
    build: (c) => {
      const linkedin = [
        `${c.title} — ${c.company}.`,
        `${c.location}${c.pay ? ` | ${c.pay}` : ""}${c.category ? ` | ${c.category}` : ""}.`,
        c.snippet || `Apply if it's a match.`,
        c.url,
        c.hashtagsLinkedIn,
      ].join("\n");
      const xBody = `${c.company} is hiring: ${c.title}. ${c.location}${c.pay ? `. ${c.pay}` : ""}.`;
      return { linkedin, x: buildX(xBody, c.url, c.hashtagsX) };
    },
  },
  {
    id: "momentum",
    label: "Momentum",
    build: (c) => {
      const linkedin = [
        `${c.company} just opened a ${c.title} role.`,
        c.snippet || `If you've been looking for a ${c.skillPhrase}-focused remote role, this is a clean lead.`,
        `Location: ${c.location}${c.pay ? ` · Pay: ${c.pay}` : ""}\nApply: ${c.url}`,
        c.hashtagsLinkedIn,
      ].join("\n");
      const xBody = `New role: ${c.title} at ${c.company}. ${c.location}${c.pay ? `, ${c.pay}` : ""}.`;
      return { linkedin, x: buildX(xBody, c.url, c.hashtagsX) };
    },
  },
  {
    id: "insider",
    label: "Insider angle",
    build: (c) => {
      const linkedin = [
        `Know someone good at ${c.skillPhrase}? Send this their way.`,
        `${c.company} needs a ${c.title}${c.pay ? ` (${c.pay})` : ""}. ${c.location}.`,
        c.snippet || `Straightforward role, clear scope, real impact on AI systems.`,
        c.url,
        c.hashtagsLinkedIn,
      ].join("\n");
      const xBody = `Know a ${c.skillPhrase} pro? ${c.company} is hiring a ${c.title}${c.pay ? ` (${c.pay})` : ""}.`;
      return { linkedin, x: buildX(xBody, c.url, c.hashtagsX) };
    },
  },
];

export function pickTemplateId(opts: {
  opportunityId: string;
  avoidTemplateId?: string | null;
  random?: () => number;
}): string {
  const rand = opts.random ?? Math.random;
  const pool = TEMPLATE_IDS.filter((id) => id !== opts.avoidTemplateId);
  const candidates = pool.length > 0 ? pool : [...TEMPLATE_IDS];
  // Mix a stable seed (opportunity id) with a random draw so the same job
  // can be reshuffled, but we always avoid the last-used template.
  const seed = hashString(`${opts.opportunityId}:${Math.floor(rand() * 100000)}`);
  return candidates[seed % candidates.length];
}

export function generateSocialPost(
  input: SocialPostInput,
  opts?: { templateId?: string; avoidTemplateId?: string | null; random?: () => number },
): SocialPostResult {
  const requested = opts?.templateId && TEMPLATE_IDS.includes(opts.templateId as (typeof TEMPLATE_IDS)[number])
    ? (opts.templateId as (typeof TEMPLATE_IDS)[number])
    : null;
  const templateId = requested ?? pickTemplateId({
    opportunityId: input.id,
    avoidTemplateId: opts?.avoidTemplateId,
    random: opts?.random,
  });
  const template = TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES[0];
  const ctx = buildContext(input);
  const built = template.build(ctx);
  return {
    templateId: template.id,
    templateLabel: template.label,
    linkedinText: built.linkedin.trim(),
    xText: built.x.trim(),
  };
}

export function generateSocialPostVariants(input: SocialPostInput): SocialPostResult[] {
  const ctx = buildContext(input);
  return TEMPLATES.map((t) => {
    const built = t.build(ctx);
    return {
      templateId: t.id,
      templateLabel: t.label,
      linkedinText: built.linkedin.trim(),
      xText: built.x.trim(),
    };
  });
}
