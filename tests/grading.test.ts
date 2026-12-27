import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gradeWithOpenAI } from "@/lib/grading";

const ORIGINAL_ENV = { ...process.env };
const ORIGINAL_FETCH = globalThis.fetch;

type FetchHandler = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
let calls: { url: string; method: string; init: RequestInit | undefined }[] = [];

function setFetch(handler: FetchHandler) {
  globalThis.fetch = vi.fn(handler) as typeof fetch;
}

const baseArgs = {
  trackTitle: "Language & Dialect Verification",
  type: "LANGUAGE" as const,
  rubric: ["Use vocabulary that matches the declared language and dialect."],
  questions: [
    {
      id: "q-1",
      scenario: "An Arabic AI training item is labelled 'Maghrebi'.",
      prompt: "Evaluate the dialect label.",
      rubric: ["State that the label is incorrect and the text is MSA."],
      keywords: ["MSA", "Maghrebi"],
      language: "Arabic",
      dialect: "Maghrebi / Darija",
    },
  ],
  answers: [{ questionId: "q-1", answer: "The text is MSA, not Maghrebi.", latencySec: 2 }],
  language: "Arabic",
  dialect: "Maghrebi / Darija",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  process.env = { ...ORIGINAL_ENV };
  process.env.OPENAI_API_KEY = "test-key";
  delete process.env.OPENAI_GRADING_MODEL;
  delete process.env.OPENAI_TRANSCRIBE_MODEL;
  calls = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  globalThis.fetch = ORIGINAL_FETCH;
  process.env = { ...ORIGINAL_ENV };
});

describe("gradeWithOpenAI", () => {
  it("falls back to deterministic grading when OPENAI_API_KEY is missing", async () => {
    delete process.env.OPENAI_API_KEY;
    setFetch(async () => {
      throw new Error("must not be called");
    });

    const outcome = await gradeWithOpenAI(baseArgs);

    expect(outcome.source).toBe("deterministic");
    expect(outcome.flagged).toBe(true);
    expect(outcome.reason).toBe("OPENAI_API_KEY is not configured.");
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("grades via OpenAI chat completions with strict json_schema output", async () => {
    const completed = {
      score: 88,
      strengths: ["Clear dialect reasoning."],
      gaps: ["Cite one more Maghrebi marker."],
      dialectMatch: "MSA not Maghrebi.",
      perQuestion: [
        { questionId: "q-1", score: 88, strengths: ["Clear."], gaps: ["Cite more."] },
      ],
    };
    setFetch(async (input, init) => {
      calls.push({ url: String(input), method: init?.method ?? "GET", init });
      return jsonResponse({ choices: [{ message: { content: JSON.stringify(completed) } }] });
    });

    const outcome = await gradeWithOpenAI(baseArgs);

    expect(outcome.source).toBe("openai");
    expect(outcome.flagged).toBe(false);
    expect(outcome.result).toMatchObject(completed);

    const [chatCall] = calls;
    expect(chatCall.url).toBe("https://api.openai.com/v1/chat/completions");
    expect(chatCall.method).toBe("POST");
    expect(chatCall.init?.headers).toMatchObject({ Authorization: "Bearer test-key" });
    const body = JSON.parse(String(chatCall.init?.body));
    expect(body.model).toBe("gpt-6-luna");
    expect(body.reasoning_effort).toBe("low");
    expect(body.response_format).toMatchObject({ type: "json_schema" });
    expect(body.response_format.json_schema.name).toBe("grading_result");
    expect(body.messages[0].content).toContain("Evaluate dialect accuracy and register");
  });

  it("grading_result schema is strict-compliant (additionalProperties false, all keys required)", async () => {
    let schemaBody: unknown;
    setFetch(async (input, init) => {
      const body = JSON.parse(String(init?.body));
      schemaBody = body;
      return jsonResponse({
        choices: [
          {
            message: {
              content: JSON.stringify({
                score: 80,
                strengths: ["ok"],
                gaps: [],
                dialectMatch: null,
                perQuestion: [],
              }),
            },
          },
        ],
      });
    });

    await gradeWithOpenAI(baseArgs);

    const schema = (schemaBody as { response_format?: { json_schema?: { schema?: unknown } } }).response_format?.json_schema?.schema as Record<string, unknown>;
    expect(schema.additionalProperties).toBe(false);
    expect(Array.isArray(schema.required)).toBe(true);
    const rootProps = Object.keys((schema.properties as Record<string, unknown>) ?? {});
    const rootRequired = (schema.required as string[]) ?? [];
    for (const key of rootProps) {
      expect(rootRequired).toContain(key);
    }

    const perQuestionItems = (schema.properties as Record<string, unknown>)?.perQuestion as Record<string, unknown>;
    const itemsSchema = perQuestionItems.items as Record<string, unknown>;
    expect(itemsSchema.additionalProperties).toBe(false);
    const itemProps = Object.keys((itemsSchema.properties as Record<string, unknown>) ?? {});
    const itemRequired = (itemsSchema.required as string[]) ?? [];
    for (const key of itemProps) {
      expect(itemRequired).toContain(key);
    }
  });

  it("surfaces OpenAI error details on non-2xx without leaking the API key", async () => {
    const errorBody = {
      error: {
        message: "Incorrect parameter for schema.root.properties.dialectMatch: required field missing",
        type: "invalid_request_error",
        param: "body.response_format.json_schema.schema",
        code: 400,
      },
    };
    setFetch(async () => jsonResponse(errorBody, 400));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    const outcome = await gradeWithOpenAI(baseArgs);

    expect(outcome.source).toBe("deterministic");
    expect(outcome.flagged).toBe(true);
    expect(outcome.reason).toContain("OpenAI grading failed");
    expect(consoleError).toHaveBeenCalled();
    const loggedMessage = String(consoleError.mock.calls[0][0]) + String(consoleError.mock.calls[0][1]);
    expect(loggedMessage).toContain("OpenAI returned HTTP 400");
    expect(loggedMessage).toContain("message: Incorrect parameter");
    expect(loggedMessage).toContain("param: body.response_format.json_schema.schema");
    expect(loggedMessage).toContain("code: 400");
    expect(loggedMessage).not.toContain("test-key");
    expect(loggedMessage).not.toContain("Bearer");
  });

  it("transcribes audio with gpt-transcribe using languages[] and omits singular language", async () => {
    const audioBytes = new ArrayBuffer(8);
    const transcriptText = "The text is MSA, not Maghrebi.";
    const completed = {
      score: 90,
      strengths: ["Good."],
      gaps: [],
      perQuestion: [{ questionId: "q-1", score: 90, strengths: ["Good."], gaps: [] }],
    };
    let callIndex = 0;
    setFetch(async (input, init) => {
      calls.push({ url: String(input), method: init?.method ?? "GET", init });
      callIndex += 1;
      if (callIndex === 1) {
        // GET the audio file from the R2 public URL.
        return new Response(audioBytes, { status: 200, statusText: "OK" });
      }
      if (String(input).endsWith("/audio/transcriptions")) {
        const form = init?.body as FormData;
        expect(form.get("model")).toBe("gpt-transcribe");
        expect(form.get("response_format")).toBe("json");
        expect(form.has("language")).toBe(false);
        expect(form.has("languages")).toBe(false);
        expect(form.getAll("languages[]")).toEqual(["ar", "fr", "en"]);
        const file = form.get("file") as File;
        expect(file).toBeInstanceOf(File);
        expect(file.name).toBe("sample.webm");
        expect(file.type).toBe("audio/webm");
        return jsonResponse({ text: transcriptText, languages: [] });
      }
      return jsonResponse({ choices: [{ message: { content: JSON.stringify(completed) } }] });
    });

    const outcome = await gradeWithOpenAI({ ...baseArgs, audioUrl: "https://r2.example.com/sample.webm" });

    expect(outcome.source).toBe("openai");
    expect(outcome.flagged).toBe(false);
    expect(outcome.result.score).toBe(90);

    const transcribeCall = calls.find((c) => String(c.url).endsWith("/audio/transcriptions"));
    expect(transcribeCall).toBeDefined();
    expect(transcribeCall!.method).toBe("POST");
    expect(transcribeCall!.init?.headers).toMatchObject({ Authorization: "Bearer test-key" });

    const chatBody = JSON.parse(
      String(calls.find((c) => String(c.url).endsWith("/chat/completions"))?.init?.body),
    );
    expect(chatBody.messages[0].content).toContain(transcriptText);
    expect(chatBody.messages[0].content).toContain("not on acoustic accent");
  });

  it("falls back to deterministic grading when OpenAI request fails", async () => {
    setFetch(async () => {
      throw new Error("network down");
    });

    const outcome = await gradeWithOpenAI(baseArgs);

    expect(outcome.source).toBe("deterministic");
    expect(outcome.flagged).toBe(true);
    expect(outcome.reason).toContain("OpenAI grading failed");
  });

  it("falls back to deterministic grading when OpenAI returns invalid JSON", async () => {
    setFetch(async () => jsonResponse({ choices: [{ message: { content: "not json" } }] }));

    const outcome = await gradeWithOpenAI(baseArgs);

    expect(outcome.source).toBe("deterministic");
    expect(outcome.flagged).toBe(true);
  });
});
