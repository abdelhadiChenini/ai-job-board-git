import {
  parseGradeResponse,
  type AssessmentQuestion,
  type GradeResult,
  type SubmittedAnswer,
} from "@/lib/assessments";

const GRADING_MODEL = process.env.OPENAI_GRADING_MODEL ?? "gpt-6-luna";
const TRANSCRIBE_MODEL = process.env.OPENAI_TRANSCRIBE_MODEL ?? "gpt-transcribe";
const GRADING_ENDPOINT = "https://api.openai.com/v1/chat/completions";
const TRANSCRIBE_ENDPOINT = "https://api.openai.com/v1/audio/transcriptions";
const LANGUAGE_HINTS = ["ar", "fr", "en"];

export type GradeOutcome = {
  result: GradeResult;
  source: "openai" | "deterministic";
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
  transcript?: string | null;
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
    args.transcript
      ? [
          "An optional 60-second spoken audio sample was transcribed and is provided below as text. Grade the candidate on the transcript's grammar, vocabulary, coherence, and dialect phrasing — not on acoustic accent or recording quality.",
          "",
          "Transcript:",
          args.transcript,
        ].join("\n")
      : "",
    "Overall rubric criteria:",
    rubricText,
    "",
    "Grade each response against the rubric. Award credit for concrete reasoning, accurate concepts and scenario-specific justification; penalise vague, generic or off-rubric answers.",
    "Return ONLY strict JSON matching the grading_result schema (no markdown):",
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

async function transcribeAudio(audioUrl: string, apiKey: string): Promise<string> {
  const audioResponse = await fetch(audioUrl, { signal: AbortSignal.timeout(30000) });
  if (!audioResponse.ok) {
    throw new Error(`Audio fetch failed: ${audioResponse.status}`);
  }
  const buffer = await audioResponse.arrayBuffer();

  const formData = new FormData();
  formData.append("file", new File([buffer], "sample.webm", { type: "audio/webm" }));
  formData.append("model", TRANSCRIBE_MODEL);
  formData.append("response_format", "json");
  for (const hint of LANGUAGE_HINTS) {
    formData.append("languages[]", hint);
  }

  const response = await fetch(TRANSCRIBE_ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: formData,
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    throw new Error(`Transcribe returned HTTP ${response.status}`);
  }
  const data = (await response.json()) as { text?: string; languages?: string[] };
  if (typeof data.text !== "string") {
    throw new Error("Transcription returned no text");
  }
  return data.text;
}

async function callChatCompletions(apiKey: string, prompt: string, questionCount: number): Promise<GradeResult> {
  const schema = {
    name: "grading_result",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        score: { type: "integer", minimum: 0, maximum: 100 },
        strengths: { type: "array", items: { type: "string" } },
        gaps: { type: "array", items: { type: "string" } },
        dialectMatch: { type: ["string", "null"] },
        perQuestion: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              questionId: { type: "string" },
              score: { type: "integer", minimum: 0, maximum: 100 },
              strengths: { type: "array", items: { type: "string" } },
              gaps: { type: "array", items: { type: "string" } },
            },
            required: ["questionId", "score", "strengths", "gaps"],
          },
        },
      },
      required: ["score", "strengths", "gaps", "dialectMatch", "perQuestion"],
    },
  };

  const response = await fetch(GRADING_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: GRADING_MODEL,
      reasoning_effort: "low",
      response_format: { type: "json_schema", json_schema: schema },
      messages: [{ role: "user", content: prompt }],
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    let safeDetail = "";
    try {
      const errorJson = JSON.parse(errorText);
      const error = errorJson && typeof errorJson === "object" && "error" in errorJson ? (errorJson as { error?: unknown }).error : undefined;
      if (error && typeof error === "object" && !Array.isArray(error)) {
        const parts: string[] = [];
        const err = error as Record<string, unknown>;
        if (err.message) parts.push(`message: ${String(err.message)}`);
        if (err.param) parts.push(`param: ${String(err.param)}`);
        if (err.code) parts.push(`code: ${String(err.code)}`);
        safeDetail = parts.join("; ") || errorText.slice(0, 600);
      } else {
        safeDetail = errorText.slice(0, 600);
      }
    } catch {
      safeDetail = errorText.slice(0, 600);
    }
    throw new Error(`OpenAI returned HTTP ${response.status}: ${safeDetail}`);
  }
  const data = (await response.json()) as {
    choices?: { message?: { content?: string | null } }[];
  };
  const content = data.choices?.[0]?.message?.content ?? "";
  if (!content) {
    throw new Error("OpenAI returned empty content");
  }
  const parsed = parseGradeResponse(JSON.parse(content), questionCount);
  if (!parsed) {
    throw new Error("OpenAI response missing a valid score");
  }
  return parsed;
}

export async function gradeWithOpenAI(args: {
  trackTitle: string;
  type: "ROLE" | "LANGUAGE";
  rubric: string[];
  questions: AssessmentQuestion[];
  answers: SubmittedAnswer[];
  language?: string | null;
  dialect?: string | null;
  audioUrl?: string | null;
}): Promise<GradeOutcome> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return {
      result: {} as GradeResult,
      source: "deterministic",
      flagged: true,
      reason: "OPENAI_API_KEY is not configured.",
    };
  }

  let transcript: string | null = null;
  if (args.audioUrl) {
    try {
      transcript = await transcribeAudio(args.audioUrl, apiKey);
    } catch {
      // transcription unavailable; fall back to deterministic grading
    }
  }

  try {
    const prompt = buildPrompt({
      trackTitle: args.trackTitle,
      type: args.type,
      rubric: args.rubric,
      questions: args.questions,
      answers: args.answers,
      language: args.language,
      dialect: args.dialect,
      transcript,
    });
    const parsed = await callChatCompletions(apiKey, prompt, args.questions.length);
    return { result: parsed, source: "openai", flagged: false };
  } catch (error) {
    console.error("[assessments] OpenAI grading failed:", error);
    return {
      result: {} as GradeResult,
      source: "deterministic",
      flagged: true,
      reason: "OpenAI grading failed; deterministic rubric scorer used.",
    };
  }
}
