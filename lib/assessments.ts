export type AssessmentQuestion = {
  id: string;
  scenario: string;
  prompt: string;
  rubric: string[];
  keywords: string[];
  language?: string;
  dialect?: string;
};

export type PracticeExample = {
  title: string;
  scenario: string;
  prompt: string;
  sampleAnswer: string;
};

export type AssessmentTrackContent = {
  rubric: string[];
  practiceExample: PracticeExample;
  questions: AssessmentQuestion[];
  sampleSize: number;
  languageOptions?: { language: string; dialects: string[] }[];
  voicePrompt?: string;
};

export type SubmittedAnswer = {
  questionId: string;
  answer: string;
  latencySec: number;
};

export type GradeResult = {
  score: number;
  strengths: string[];
  gaps: string[];
  dialectMatch?: string;
  perQuestion: {
    questionId: string;
    score: number;
    strengths: string[];
    gaps: string[];
  }[];
};

export const LANGUAGES_AND_DIALECTS: { language: string; dialects: string[] }[] = [
  { language: "Afrikaans", dialects: [] },
  { language: "Amharic", dialects: [] },
  { language: "Arabic", dialects: ["MSA (Modern Standard Arabic)", "Maghrebi / Darija", "Algerian", "Moroccan", "Tunisian", "Egyptian", "Levantine", "Gulf / Khaleeji", "Iraqi", "Sudanese", "Yemeni"] },
  { language: "Armenian", dialects: [] },
  { language: "Azerbaijani", dialects: [] },
  { language: "Basque", dialects: [] },
  { language: "Bengali", dialects: [] },
  { language: "Berber / Tamazight", dialects: ["Tamazight (Central Atlas)", "Tachelhit", "Tarifit", "Kabyle", "Tuareg"] },
  { language: "Bulgarian", dialects: [] },
  { language: "Burmese", dialects: [] },
  { language: "Catalan", dialects: [] },
  { language: "Chinese (Cantonese)", dialects: ["Hong Kong", "Guangdong"] },
  { language: "Chinese (Hokkien)", dialects: [] },
  { language: "Chinese (Mandarin)", dialects: ["Simplified (Mainland)", "Traditional (Taiwan/HK)"] },
  { language: "Croatian", dialects: [] },
  { language: "Czech", dialects: [] },
  { language: "Danish", dialects: [] },
  { language: "Dutch", dialects: ["Netherlands", "Belgian / Flemish"] },
  { language: "English", dialects: ["US", "UK", "Canadian", "Australian", "Indian", "Nigerian", "South African"] },
  { language: "Estonian", dialects: [] },
  { language: "Finnish", dialects: [] },
  { language: "French", dialects: ["Metropolitan (France)", "Canadian / Québec", "North African / Maghrebi", "West / Central African", "Belgian", "Swiss"] },
  { language: "Georgian", dialects: [] },
  { language: "German", dialects: ["Germany", "Austria", "Switzerland"] },
  { language: "Greek", dialects: [] },
  { language: "Gujarati", dialects: [] },
  { language: "Hausa", dialects: [] },
  { language: "Hebrew", dialects: [] },
  { language: "Hindi", dialects: [] },
  { language: "Hungarian", dialects: [] },
  { language: "Icelandic", dialects: [] },
  { language: "Indonesian", dialects: [] },
  { language: "Irish", dialects: [] },
  { language: "Italian", dialects: [] },
  { language: "Japanese", dialects: [] },
  { language: "Kazakh", dialects: [] },
  { language: "Khmer", dialects: [] },
  { language: "Korean", dialects: [] },
  { language: "Kurdish", dialects: ["Kurmanji", "Sorani"] },
  { language: "Latvian", dialects: [] },
  { language: "Lithuanian", dialects: [] },
  { language: "Malagasy", dialects: [] },
  { language: "Malay", dialects: [] },
  { language: "Marathi", dialects: [] },
  { language: "Mongolian", dialects: [] },
  { language: "Nepali", dialects: [] },
  { language: "Norwegian", dialects: [] },
  { language: "Pashto", dialects: [] },
  { language: "Persian (Farsi)", dialects: [] },
  { language: "Polish", dialects: [] },
  { language: "Portuguese", dialects: ["Brazil", "Portugal"] },
  { language: "Punjabi", dialects: [] },
  { language: "Romanian", dialects: [] },
  { language: "Russian", dialects: [] },
  { language: "Serbian", dialects: [] },
  { language: "Sinhala", dialects: [] },
  { language: "Slovak", dialects: [] },
  { language: "Slovenian", dialects: [] },
  { language: "Somali", dialects: [] },
  { language: "Spanish", dialects: ["Spain", "Mexico", "Argentina", "Colombia", "Caribbean", "Latin America (General)"] },
  { language: "Swahili", dialects: [] },
  { language: "Swedish", dialects: [] },
  { language: "Tagalog / Filipino", dialects: [] },
  { language: "Tamil", dialects: [] },
  { language: "Telugu", dialects: [] },
  { language: "Thai", dialects: [] },
  { language: "Turkish", dialects: [] },
  { language: "Ukrainian", dialects: [] },
  { language: "Urdu", dialects: [] },
  { language: "Uzbek", dialects: [] },
  { language: "Vietnamese", dialects: [] },
  { language: "Welsh", dialects: [] },
  { language: "Yoruba", dialects: [] },
  { language: "Zulu", dialects: [] },
].sort((a, b) => a.language.localeCompare(b.language));

export const LANGUAGE_OTHER_VALUE = "__other__";

export const VERIFIABLE_LANGUAGES = ["Arabic", "French", "English"] as const;

export const VERIFIABLE_LANGUAGE_OPTIONS = VERIFIABLE_LANGUAGES.map(
  (language) =>
    LANGUAGES_AND_DIALECTS.find((item) => item.language.toLowerCase() === language.toLowerCase()) ?? {
      language,
      dialects: [],
    },
);

export const VERIFICATION_AVAILABILITY_NOTE =
  "Verification badges are currently available for Arabic, French, and English. Other languages appear on your profile as self-reported.";

export const PROFICIENCY_LEVELS = [
  "Native",
  "Fluent",
  "Advanced",
  "Intermediate",
  "Basic",
] as const;

export function findLanguageOption(language: string): { language: string; dialects: string[] } | null {
  const needle = language.trim().toLowerCase();
  if (!needle) return null;
  return LANGUAGES_AND_DIALECTS.find((item) => item.language.toLowerCase() === needle) ?? null;
}

export function isKnownLanguage(language: string): boolean {
  return findLanguageOption(language) !== null;
}

export function normalizeLanguageName(language: string): string {
  return findLanguageOption(language)?.language ?? language.trim();
}

export function isVerifiableLanguage(language: string): boolean {
  const needle = normalizeLanguageName(language).trim().toLowerCase();
  return VERIFIABLE_LANGUAGES.some((item) => item.toLowerCase() === needle);
}


export function isValidDialectForLanguage(language: string, dialect: string | null | undefined): boolean {
  if (!dialect || !dialect.trim()) return true;
  const option = findLanguageOption(language);
  if (!option) return true;
  if (option.dialects.length === 0) return true;
  const needle = dialect.trim().toLowerCase();
  return option.dialects.some((d) => d.toLowerCase() === needle);
}

export function normalizeDialectName(language: string, dialect: string | null | undefined): string | null {
  if (!dialect || !dialect.trim()) return null;
  const option = findLanguageOption(language);
  if (!option) return dialect.trim();
  const needle = dialect.trim().toLowerCase();
  const match = option.dialects.find((d) => d.toLowerCase() === needle);
  return match ?? dialect.trim();
}

export function parseTrackContent(raw: unknown): AssessmentTrackContent {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      rubric: [],
      practiceExample: {
        title: "Practice example",
        scenario: "",
        prompt: "",
        sampleAnswer: "",
      },
      questions: [],
      sampleSize: 3,
    };
  }

  const obj = raw as Record<string, unknown>;
  const rubric = Array.isArray(obj.rubric)
    ? obj.rubric.filter((item): item is string => typeof item === "string")
    : [];
  const practiceRaw =
    obj.practiceExample && typeof obj.practiceExample === "object"
      ? (obj.practiceExample as Record<string, unknown>)
      : {};
  const practiceExample: PracticeExample = {
    title: typeof practiceRaw.title === "string" ? practiceRaw.title : "Practice example",
    scenario: typeof practiceRaw.scenario === "string" ? practiceRaw.scenario : "",
    prompt: typeof practiceRaw.prompt === "string" ? practiceRaw.prompt : "",
    sampleAnswer: typeof practiceRaw.sampleAnswer === "string" ? practiceRaw.sampleAnswer : "",
  };
  const questions = Array.isArray(obj.questions)
    ? obj.questions
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
        .map((item, index) => ({
          id: typeof item.id === "string" ? item.id : `q-${index + 1}`,
          scenario: typeof item.scenario === "string" ? item.scenario : "",
          prompt: typeof item.prompt === "string" ? item.prompt : "",
          rubric: Array.isArray(item.rubric)
            ? item.rubric.filter((entry): entry is string => typeof entry === "string")
            : [],
          keywords: Array.isArray(item.keywords)
            ? item.keywords.filter((entry): entry is string => typeof entry === "string")
            : [],
          language: typeof item.language === "string" ? item.language : undefined,
          dialect: typeof item.dialect === "string" ? item.dialect : undefined,
        }))
    : [];
  const sampleSize =
    typeof obj.sampleSize === "number" && obj.sampleSize > 0
      ? Math.floor(obj.sampleSize)
      : Math.min(3, questions.length || 3);
  const languageOptions = Array.isArray(obj.languageOptions)
    ? obj.languageOptions.filter(
        (entry): entry is { language: string; dialects: string[] } =>
          Boolean(entry) &&
          typeof entry === "object" &&
          typeof (entry as Record<string, unknown>).language === "string" &&
          Array.isArray((entry as Record<string, unknown>).dialects),
      )
    : undefined;
  const voicePrompt = typeof obj.voicePrompt === "string" ? obj.voicePrompt : undefined;

  return {
    rubric,
    practiceExample,
    questions,
    sampleSize,
    languageOptions,
    voicePrompt,
  };
}

export function pickRandomSubset<T>(items: T[], size: number): T[] {
  if (size >= items.length) return [...items];
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.max(0, size));
}

export function parseSubmittedAnswers(raw: unknown): SubmittedAnswer[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === "object")
    .map((entry) => ({
      questionId: typeof entry.questionId === "string" ? entry.questionId : "",
      answer: typeof entry.answer === "string" ? entry.answer.slice(0, 10000) : "",
      latencySec:
        typeof entry.latencySec === "number" && Number.isFinite(entry.latencySec)
          ? Math.max(0, Math.min(3600, entry.latencySec))
          : 0,
    }))
    .filter((entry) => entry.questionId);
}

export function computeIntegrityScore(tabSwitches: number, pasteFlags: number): number {
  return Math.max(0, Math.min(100, 100 - tabSwitches * 10 - pasteFlags * 15));
}

export function isIntegrityClean(tabSwitches: number, pasteFlags: number): boolean {
  return tabSwitches === 0 && pasteFlags === 0;
}

export function getCooldownUntil(lastFailedAt: Date, cooldownDays: number): Date {
  return new Date(lastFailedAt.getTime() + cooldownDays * 24 * 60 * 60 * 1000);
}

export function languageTargetKey(language: string, dialect?: string | null): string {
  const lang = language.trim();
  const dia = dialect?.trim();
  return dia ? `${lang}|${dia}` : lang;
}

export function parseLanguageTargetKey(key: string): { language: string; dialect: string | null } {
  const [language, dialect] = key.split("|");
  return { language: language ?? key, dialect: dialect || null };
}

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitWords(value: string): string[] {
  return normalizeText(value).split(" ").filter((word) => word.length > 1);
}

export function scoreAnswerDeterministically(
  question: AssessmentQuestion,
  answer: string,
): { score: number; strengths: string[]; gaps: string[] } {
  const normalized = normalizeText(answer);
  const words = splitWords(answer);
  const keywords = question.keywords.map(normalizeText).filter(Boolean);

  const matched = keywords.filter((keyword) => {
    if (keyword.includes(" ")) return normalized.includes(keyword);
    return words.some((word) => word === keyword || word.startsWith(keyword) || keyword.startsWith(word));
  });
  const coverage = keywords.length > 0 ? matched.length / keywords.length : 0;

  const lengthFactor =
    words.length >= 45 ? 1 : words.length >= 25 ? 0.9 : words.length >= 12 ? 0.75 : 0.45;
  const score = Math.round(Math.max(0, Math.min(100, coverage * lengthFactor * 100)));

  const strengths: string[] = [];
  const gaps: string[] = [];

  if (matched.length > 0) {
    strengths.push(`Addressed ${matched.length} of ${keywords.length} key evaluation concepts.`);
  }
  if (words.length >= 25) {
    strengths.push("Provided a substantive, developed justification.");
  }
  if (score < 75) {
    gaps.push(
      keywords.length > matched.length
        ? "Cover more of the scenario's core criteria with concrete reasoning."
        : "Expand your justification with specific, verifiable examples.",
    );
    if (question.rubric.length > 0) {
      gaps.push(`Check the rubric: ${question.rubric[0]}`);
    }
  }

  return { score, strengths, gaps };
}

export function gradeDeterministically(
  questions: AssessmentQuestion[],
  answers: SubmittedAnswer[],
  language?: string | null,
  dialect?: string | null,
): GradeResult {
  const answerMap = new Map(answers.map((entry) => [entry.questionId, entry.answer]));
  const perQuestion = questions.map((question) => {
    const result = scoreAnswerDeterministically(question, answerMap.get(question.id) ?? "");
    return {
      questionId: question.id,
      score: result.score,
      strengths: result.strengths,
      gaps: result.gaps,
    };
  });

  const score =
    perQuestion.length > 0
      ? Math.round(perQuestion.reduce((sum, item) => sum + item.score, 0) / perQuestion.length)
      : 0;
  const strengths = Array.from(new Set(perQuestion.flatMap((item) => item.strengths))).slice(0, 4);
  const gaps = Array.from(new Set(perQuestion.flatMap((item) => item.gaps))).slice(0, 4);
  if (gaps.length === 0) {
    strengths.push("All graded responses met the core rubric expectations.");
  }

  const result: GradeResult = { score, strengths, gaps, perQuestion };
  if (language) {
    result.dialectMatch = dialect
      ? `Written responses reviewed for ${language} (${dialect}); manual confirmation pending.`
      : `Written responses reviewed for ${language}; manual confirmation pending.`;
  }
  return result;
}

export function parseGradeResponse(raw: unknown, questionCount: number): GradeResult | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const score = typeof obj.score === "number" ? obj.score : Number(obj.score);
  if (!Number.isFinite(score)) return null;
  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
  const asStrings = (value: unknown): string[] =>
    Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string" && Boolean(item.trim())).slice(0, 6)
      : [];
  const perQuestionRaw = Array.isArray(obj.perQuestion) ? obj.perQuestion : [];
  const perQuestion = perQuestionRaw
    .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === "object")
    .map((entry, index) => ({
      questionId: typeof entry.questionId === "string" ? entry.questionId : `q-${index + 1}`,
      score: Math.max(0, Math.min(100, Math.round(Number(entry.score) || 0))),
      strengths: asStrings(entry.strengths),
      gaps: asStrings(entry.gaps),
    }))
    .slice(0, questionCount);

  return {
    score: clampedScore,
    strengths: asStrings(obj.strengths),
    gaps: asStrings(obj.gaps),
    dialectMatch: typeof obj.dialectMatch === "string" ? obj.dialectMatch : undefined,
    perQuestion,
  };
}

