import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  session: { user: { id: "user-1" } } as { user: { id: string } } | null,
  created: [] as Record<string, unknown>[],
}));

vi.mock("next-auth", () => ({
  getServerSession: async () => state.session,
}));

vi.mock("@/lib/auth", () => ({ authOptions: {} }));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    assessmentTrack: {
      findUnique: async () => ({
        id: "track-lang",
        slug: "language-dialect-check",
        type: "LANGUAGE",
        active: true,
        durationMinutes: 20,
        passingScore: 75,
        cooldownDays: 14,
        questionsJson: {
          rubric: [],
          practiceExample: { title: "Practice", scenario: "", prompt: "", sampleAnswer: "" },
          sampleSize: 3,
          questions: [
            { id: "ar-1", scenario: "", prompt: "", rubric: [], keywords: [], language: "Arabic" },
            { id: "ar-2", scenario: "", prompt: "", rubric: [], keywords: [], language: "Arabic" },
            { id: "fr-1", scenario: "", prompt: "", rubric: [], keywords: [], language: "French" },
            { id: "en-1", scenario: "", prompt: "", rubric: [], keywords: [], language: "English" },
          ],
        },
      }),
    },
    assessmentAttempt: {
      findMany: async () => [],
      create: async ({ data }: { data: Record<string, unknown> }) => {
        state.created.push(data);
        return { ...data, id: "attempt-1", startedAt: new Date("2026-01-01T00:00:00.000Z") };
      },
    },
  },
}));

import {
  isVerifiableLanguage,
  LANGUAGES_AND_DIALECTS,
  LANGUAGE_OTHER_VALUE,
  VERIFIABLE_LANGUAGE_OPTIONS,
  VERIFICATION_AVAILABILITY_NOTE,
} from "@/lib/assessments";
import { parseExpertLanguages } from "@/lib/languages";

async function start(body: Record<string, unknown>) {
  const { POST } = await import("@/app/api/assessments/[trackSlug]/start/route");
  return POST(
    new Request("https://example.com/api/assessments/language-dialect-check/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ trackSlug: "language-dialect-check" }) },
  );
}

beforeEach(() => {
  state.session = { user: { id: "user-1" } };
  state.created = [];
});

afterEach(() => {
  vi.resetModules();
});

describe("verifiable language helpers", () => {
  it("accepts only Arabic, French, and English case-insensitively", () => {
    for (const value of ["Arabic", "arabic", "  FRENCH  ", "English", "english"]) {
      expect(isVerifiableLanguage(value)).toBe(true);
    }
    for (const value of ["Spanish", "Hindi", "Klingon", LANGUAGE_OTHER_VALUE, ""]) {
      expect(isVerifiableLanguage(value)).toBe(false);
    }
  });

  it("keeps the full language list separate from verification options", () => {
    expect(VERIFIABLE_LANGUAGE_OPTIONS.map((option) => option.language)).toEqual([
      "Arabic",
      "French",
      "English",
    ]);
    expect(VERIFIABLE_LANGUAGE_OPTIONS.every((option) => option.dialects.length > 0)).toBe(true);
    expect(LANGUAGES_AND_DIALECTS.length).toBeGreaterThan(3);
    expect(LANGUAGES_AND_DIALECTS.some((option) => option.language === "Spanish")).toBe(true);
    expect(
      VERIFICATION_AVAILABILITY_NOTE,
    ).toBe(
      "Verification badges are currently available for Arabic, French, and English. Other languages appear on your profile as self-reported.",
    );
  });

  it("still accepts full-list and custom languages for expert profiles", () => {
    expect(parseExpertLanguages([{ language: "Spanish", dialect: "Castilian", proficiency: "Fluent" }])).toEqual([
      { language: "Spanish", dialect: "Castilian", proficiency: "Fluent" },
    ]);
    expect(parseExpertLanguages([{ language: "Klingon", dialect: null, proficiency: "Native" }])).toEqual([
      { language: "Klingon", dialect: null, proficiency: "Native" },
    ]);
  });
});

describe("language verification start route", () => {
  it("rejects unsupported languages with the exact 400 message", async () => {
    for (const language of ["Spanish", "Hindi", "Klingon", LANGUAGE_OTHER_VALUE]) {
      const response = await start({ language });
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: "Verification tests are currently available for Arabic, French, and English only.",
      });
    }
    expect(state.created).toHaveLength(0);
  });

  it("accepts Arabic, French, and English and serves language-scoped questions", async () => {
    for (const [input, expected] of [
      ["arabic", "Arabic"],
      ["french", "French"],
      ["ENGLISH", "English"],
    ] as const) {
      const response = await start({ language: input, dialect: "" });
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.language).toBe(expected);
      expect(body.questions.length).toBeGreaterThan(0);
      expect(body.questions.every((q: { language?: string }) => q.language === expected)).toBe(true);
    }
    expect(state.created.map((entry) => entry.language)).toEqual(["Arabic", "French", "English"]);
  });
});
