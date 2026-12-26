import {
  parseGradeResponse,
  type AssessmentQuestion,
  type GradeResult,
  type SubmittedAnswer,
} from "@/lib/assessments";

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

export type GradeOutcome = {
  result: GradeResult;
  source: "gemini" | "deterministic";
  flagged: boolean;
  reason?: string;
};

function buildPrompt(args: {
  trackTitle: string;
  type: "ROLE" | "LANGUAGE";
  rubric: string[];
  questions: AssessmentQuestion[];
  answers: SubmittedAnswer[];
  language?: string | null;
  dialect?: string | null;
  hasAudio: boolean;
}): string {
  const rubricText = args.rubric.map((item, i) => `${i + 1}. ${item}`).join("\n");
  const qaText = args.questions
    .map((question) => {
      const answer = args.answers.find((a) => a.questionId === question.id)?.answer ?? "";
      return [
        `Question ID: ${question.id}`,
        `Scenario: ${question.scenario}`,
        `Prompt: ${question.prompt}`,
        `Rubric for this question: ${question.rubric.join(" | ")}`,
        `Candidate answer: ${answer || "[no answer provided]"}`,
      ].join("\n");
    })
    .join("\n\n");

  return [
    "You are a strict, fair assessment grader for an AI expert verification platform.",
    `Assessment: ${args.trackTitle} (${args.type}).`,
    args.language
      ? `Target language: ${args.language}${args.dialect ? `, dialect/variant: ${args.dialect}` : ""}. Evaluate dialect accuracy and register.`
      : "",
    args.hasAudio
      ? "An optional 60-second spoken audio sample is attached. Consider clarity, fluency and language/dialect match, but do not let a missing or inaudible clip invalidate an otherwise strong written answer."
      : "",
    "Overall rubric criteria:",
    rubricText,
    "",
    "Grade each response against the rubric. Award credit for concrete reasoning, accurate concepts and scenario-specific justification; penalise vague, generic or off-rubric answers.",
    "Return ONLY strict JSON matching this exact shape (no markdown):",
    JSON.stringify({
      score: 0,
      strengths: ["string"],
      gaps: ["string"],
      dialectMatch: "string (only for LANGUAGE tracks, otherwise omit)",
      perQuestion: [
        {
          questionId: "q-1",
          score: 0,
          strengths: ["string"],
          gaps: ["string"],
        },
      ],
    }),
    "score and perQuestion[].score are integers from 0 to 100. Strengths and gaps must be short, actionable sentences.",
    "",
    qaText,
  ]
    .filter(Boolean)
    .join("\n");
}

export async function gradeWithGemini(args: {
  trackTitle: string;
  type: "ROLE" | "LANGUAGE";
  rubric: string[];
  questions: AssessmentQuestion[];
  answers: SubmittedAnswer[];
  language?: string | null;
  dialect?: string | null;
  audioUrl?: string | null;
}): Promise<GradeOutcome> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      result: {} as GradeResult,
      source: "deterministic",
      flagged: true,
      reason: "GEMINI_API_KEY is not configured.",
    };
  }

  const parts: Record<string, unknown>[] = [
    {
      text: buildPrompt({
        trackTitle: args.trackTitle,
        type: args.type,
        rubric: args.rubric,
        questions: args.questions,
        answers: args.answers,
        language: args.language,
        dialect: args.dialect,
        hasAudio: Boolean(args.audioUrl),
      }),
    },
  ];

  if (args.audioUrl) {
    parts.push({
      fileData: {
        fileUri: args.audioUrl,
        mimeType: "audio/webm",
      },
    });
  }

  try {
    const response = await fetch(GEMINI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      return {
        result: {} as GradeResult,
        source: "deterministic",
        flagged: true,
        reason: `Gemini returned HTTP ${response.status}.`,
      };
    }

    const payload = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return {
        result: {} as GradeResult,
        source: "deterministic",
        flagged: true,
        reason: "Gemini did not return JSON.",
      };
    }

    const parsed = parseGradeResponse(JSON.parse(jsonMatch[0]), args.questions.length);
    if (!parsed) {
      return {
        result: {} as GradeResult,
        source: "deterministic",
        flagged: true,
        reason: "Gemini response was missing a valid score.",
      };
    }

    return { result: parsed, source: "gemini", flagged: false };
  } catch (error) {
    console.error("[assessments] Gemini grading failed:", error);
    return {
      result: {} as GradeResult,
      source: "deterministic",
      flagged: true,
      reason: "Gemini grading failed; deterministic rubric scorer used.",
    };
  }
}
