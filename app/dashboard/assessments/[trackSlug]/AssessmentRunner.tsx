"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { AssessmentQuestion, PracticeExample } from "@/lib/assessments";
import { LANGUAGES_AND_DIALECTS, LANGUAGE_OTHER_VALUE } from "@/lib/assessments";
import { languageDialects } from "@/lib/languages";

type StartResponse = {
  attemptId: string;
  startedAt: string;
  durationMinutes: number;
  passingScore: number;
  type: "ROLE" | "LANGUAGE";
  title: string;
  rubric: string[];
  practiceExample: PracticeExample;
  voicePrompt?: string;
  language: string | null;
  dialect: string | null;
  questions: AssessmentQuestion[];
};

type Feedback = {
  score: number;
  strengths: string[];
  gaps: string[];
  dialectMatch?: string;
  source?: "gemini" | "deterministic";
  reason?: string | null;
  integrityScore?: number;
  integrityClean?: boolean;
  passingScore?: number;
  cooldownUntil?: string | null;
  perQuestion?: {
    questionId: string;
    score: number;
    strengths: string[];
    gaps: string[];
  }[];
};

type SubmitResponse = {
  attemptId: string;
  status: "PASSED" | "FAILED" | "FLAGGED";
  score: number;
  integrityScore: number;
  integrityClean: boolean;
  passingScore: number;
  feedback: Feedback;
  badge: { id: string; label: string; score: number; topVetted: boolean } | null;
  cooldownUntil: string | null;
};

type RunnerProps = {
  slug: string;
  title: string;
  description: string;
  type: "ROLE" | "LANGUAGE";
  durationMinutes: number;
  passingScore: number;
  cooldownDays: number;
  rubric: string[];
  practiceExample: PracticeExample;
  languageOptions: { language: string; dialects: string[] }[];
  voicePrompt?: string;
  audioEnabled: boolean;
  cooldownUntil: string | null;
  passedAlready: boolean;
};

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatTime(seconds: number): string {
  const mins = Math.floor(Math.max(0, seconds) / 60);
  const secs = Math.max(0, seconds) % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function AssessmentRunner(props: RunnerProps) {
  const [stage, setStage] = useState<"intro" | "running" | "result">("intro");
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [appealing, setAppealing] = useState(false);
  const [appealed, setAppealed] = useState(false);

  const [language, setLanguage] = useState(
    LANGUAGES_AND_DIALECTS.find((item) => item.language === props.languageOptions[0]?.language)?.language
    ?? LANGUAGES_AND_DIALECTS[0]?.language
    ?? "Arabic",
  );
  const [customLanguage, setCustomLanguage] = useState("");
  const [dialect, setDialect] = useState("");
  const [customDialect, setCustomDialect] = useState("");
  const [startData, setStartData] = useState<StartResponse | null>(null);
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [latencies, setLatencies] = useState<Record<string, number>>({});
  const [tabSwitches, setTabSwitches] = useState(0);
  const [pasteFlags, setPasteFlags] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(props.durationMinutes * 60);
  const [submitResult, setSubmitResult] = useState<SubmitResponse | null>(null);

  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrlPreview, setAudioUrlPreview] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  const questionEnteredAt = useRef<number>(0);
  const lastSwitchAt = useRef<number>(0);
  const submittedRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const languageSelectValue = language === LANGUAGE_OTHER_VALUE ? LANGUAGE_OTHER_VALUE : language;
  const activeLanguage = language === LANGUAGE_OTHER_VALUE ? customLanguage.trim() : language;
  const activeDialect = dialect === LANGUAGE_OTHER_VALUE ? customDialect.trim() : dialect;
  const dialectOptions = language === LANGUAGE_OTHER_VALUE ? [] : languageDialects(language);

  const recordLatency = useCallback(() => {
    const question = questions[currentIndex];
    if (!question) return;
    const elapsed = Math.round((Date.now() - questionEnteredAt.current) / 1000);
    setLatencies((prev) => ({
      ...prev,
      [question.id]: (prev[question.id] ?? 0) + Math.max(0, elapsed),
    }));
    questionEnteredAt.current = Date.now();
  }, [currentIndex, questions]);

  const stopRecorder = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
  }, []);

  useEffect(() => {
    return () => {
      stopRecorder();
      if (audioUrlPreview) URL.revokeObjectURL(audioUrlPreview);
    };
  }, [stopRecorder, audioUrlPreview]);

  useEffect(() => {
    if (stage !== "running") return;
    const onSwitch = () => {
      const now = Date.now();
      if (now - lastSwitchAt.current < 1500) return;
      lastSwitchAt.current = now;
      setTabSwitches((prev) => prev + 1);
    };
    const onVisibility = () => {
      if (document.hidden) onSwitch();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onSwitch);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onSwitch);
    };
  }, [stage]);

  const handleStart = async () => {
    setError(null);
    setStarting(true);
    try {
      const response = await fetch(`/api/assessments/${props.slug}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          props.type === "LANGUAGE"
            ? { language: activeLanguage, dialect: activeDialect || null }
            : {},
        ),
      });
      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setError((data as { error?: string } | null)?.error ?? "Could not start the assessment.");
        return;
      }
      const payload = data as StartResponse;
      setStartData(payload);
      setQuestions(shuffle(payload.questions));
      setCurrentIndex(0);
      setLatencies({});
      setSecondsLeft(
        Math.max(
          0,
          Math.ceil(
            (new Date(payload.startedAt).getTime() +
              payload.durationMinutes * 60 * 1000 -
              Date.now()) /
              1000,
          ),
        ),
      );
      questionEnteredAt.current = Date.now();
      setStage("running");
    } catch {
      setError("Network error while starting the assessment.");
    } finally {
      setStarting(false);
    }
  };

  const handleSubmit = useCallback(
    async (autoSubmitted = false) => {
      if (submittedRef.current || !startData) return;
      submittedRef.current = true;
      recordLatency();
      stopRecorder();
      setSubmitting(true);
      setError(null);

      try {
        let uploadedAudioUrl: string | null = null;
        let audioDurationSec: number | null = null;
        if (audioBlob && props.audioEnabled) {
          const form = new FormData();
          form.append("file", audioBlob, "voice-sample.webm");
          form.append("durationSec", String(recordSeconds));
          const uploadResponse = await fetch("/api/assessments/audio", {
            method: "POST",
            body: form,
          });
          const uploadData: unknown = await uploadResponse.json().catch(() => null);
          if (uploadResponse.ok) {
            uploadedAudioUrl = (uploadData as { audioUrl?: string })?.audioUrl ?? null;
            audioDurationSec = (uploadData as { audioDurationSec?: number })?.audioDurationSec ?? null;
          } else {
            setAudioError(
              (uploadData as { error?: string })?.error ??
                "Voice sample could not be uploaded; your written answers will still be graded.",
            );
          }
        }

        const allLatencies = Object.values(latencies);
        const avgLatencySec =
          allLatencies.length > 0
            ? allLatencies.reduce((sum, value) => sum + value, 0) / allLatencies.length
            : 0;

        const response = await fetch(`/api/assessments/${props.slug}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attemptId: startData.attemptId,
            answers: questions.map((q) => ({
              questionId: q.id,
              answer: answers[q.id] ?? "",
              latencySec: latencies[q.id] ?? 0,
            })),
            tabSwitches,
            pasteFlags,
            avgLatencySec,
            audioUrl: uploadedAudioUrl,
            audioDurationSec,
          }),
        });
        const data: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          submittedRef.current = false;
          setError((data as { error?: string } | null)?.error ?? "Could not submit your answers.");
          return;
        }
        setSubmitResult(data as SubmitResponse);
        setStage("result");
        if (autoSubmitted) {
          setError("Time is up - your answers were submitted automatically.");
        }
      } catch {
        submittedRef.current = false;
        setError("Network error while submitting your assessment.");
      } finally {
        setSubmitting(false);
      }
    },
    [
      answers,
      audioBlob,
      latencies,
      pasteFlags,
      props.audioEnabled,
      props.slug,
      questions,
      recordLatency,
      recordSeconds,
      startData,
      stopRecorder,
      tabSwitches,
    ],
  );

  useEffect(() => {
    if (stage !== "running" || !startData) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          void handleSubmit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [stage, startData, handleSubmit]);

  const startRecording = async () => {
    setAudioError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setAudioBlob(blob.size > 0 ? blob : null);
        setAudioUrlPreview((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return blob.size > 0 ? URL.createObjectURL(blob) : null;
        });
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecordSeconds(0);
      setRecording(true);
      timerRef.current = setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev >= 59) {
            stopRecorder();
            return 60;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setAudioError("Microphone access was denied. You can still complete the written assessment.");
    }
  };

  const handleAppeal = async () => {
    if (!submitResult) return;
    setAppealing(true);
    setError(null);
    try {
      const response = await fetch(`/api/assessments/attempts/${submitResult.attemptId}/appeal`, {
        method: "POST",
      });
      if (!response.ok) {
        const data: unknown = await response.json().catch(() => null);
        setError((data as { error?: string } | null)?.error ?? "Could not request review.");
        return;
      }
      setAppealed(true);
    } catch {
      setError("Network error while requesting human review.");
    } finally {
      setAppealing(false);
    }
  };

  const goToQuestion = (nextIndex: number) => {
    if (nextIndex === currentIndex) return;
    recordLatency();
    setCurrentIndex(nextIndex);
  };

  if (stage === "intro") {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Link
          href="/dashboard/assessments"
          className="inline-block text-sm text-slate-400 transition hover:text-white"
        >
          {"\u2190"} Back to assessments
        </Link>
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-blue-600/20 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-blue-300">
              {props.type === "LANGUAGE" ? "Language assessment" : "Skill assessment"}
            </span>
            <span className="rounded-full bg-white/5 px-3 py-1 text-xs text-slate-300">
              {props.durationMinutes} minutes
            </span>
            <span className="rounded-full bg-white/5 px-3 py-1 text-xs text-slate-300">
              Passing score: {props.passingScore}/100
            </span>
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white">
            {props.title}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            {props.description}
          </p>

          <div className="mt-7 rounded-xl border border-blue-500/20 bg-blue-500/5 p-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-blue-300">
              Grading rubric
            </h2>
            <ul className="mt-3 space-y-2">
              {props.rubric.map((item, index) => (
                <li key={index} className="flex items-start gap-2.5 text-sm text-slate-300">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {props.practiceExample.prompt && (
            <div className="mt-6 rounded-xl border border-slate-700 bg-slate-950/70 p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-emerald-400">
                {props.practiceExample.title} · not graded
              </p>
              <p className="mt-3 text-sm text-slate-300">
                <span className="font-semibold text-white">Scenario: </span>
                {props.practiceExample.scenario}
              </p>
              <p className="mt-2 text-sm text-slate-300">
                <span className="font-semibold text-white">Question: </span>
                {props.practiceExample.prompt}
              </p>
              <p className="mt-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-sm text-emerald-200">
                <span className="font-semibold">Example strong answer: </span>
                {props.practiceExample.sampleAnswer}
              </p>
            </div>
          )}

          {props.type === "LANGUAGE" && (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-300">
                Language
                <select
                  value={languageSelectValue}
                  onChange={(event) => {
                    setLanguage(event.target.value);
                    setDialect("");
                    setCustomDialect("");
                  }}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-200"
                >
                  {LANGUAGES_AND_DIALECTS.map((option) => (
                    <option key={option.language} value={option.language}>
                      {option.language}
                    </option>
                  ))}
                  <option value={LANGUAGE_OTHER_VALUE}>Other (specify)</option>
                </select>
              </label>
              {language === LANGUAGE_OTHER_VALUE && (
                <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-300">
                  Custom language
                  <input
                    type="text"
                    value={customLanguage}
                    onChange={(event) => setCustomLanguage(event.target.value)}
                    placeholder="Enter your language"
                    className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-500"
                  />
                </label>
              )}
              <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-300">
                Dialect / variant
                <select
                  value={dialect}
                  onChange={(event) => {
                    setDialect(event.target.value);
                    setCustomDialect("");
                  }}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-200"
                >
                  <option value="">General / no dialect</option>
                  {dialectOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                  <option value={LANGUAGE_OTHER_VALUE}>Other (specify)</option>
                </select>
              </label>
              {dialect === LANGUAGE_OTHER_VALUE && (
                <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-300">
                  Custom dialect / variant
                  <input
                    type="text"
                    value={customDialect}
                    onChange={(event) => setCustomDialect(event.target.value)}
                    placeholder="Enter your dialect or variant"
                    className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-500"
                  />
                </label>
              )}
              {props.audioEnabled && props.voicePrompt && (
                <p className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-950/60 p-4 text-xs text-slate-400">
                  {props.voicePrompt}
                </p>
              )}
            </div>
          )}

          {props.cooldownUntil && new Date(props.cooldownUntil) > new Date() && (
            <p className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-300">
              A recent failed attempt is in cooldown until{" "}
              {new Date(props.cooldownUntil).toLocaleDateString()}. You can review the
              rubric in the meantime.
            </p>
          )}

          {error && (
            <p role="alert" className="mt-5 text-sm text-red-400">
              {error}
            </p>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => void handleStart()}
              disabled={starting || (props.type === "LANGUAGE" && !activeLanguage) || Boolean(props.cooldownUntil && new Date(props.cooldownUntil) > new Date())}
              className="rounded-full bg-blue-600 px-7 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {starting ? "Preparing..." : props.passedAlready ? "Retake assessment" : "Start timed assessment"}
            </button>
            <p className="text-xs text-slate-500">
              Copy/paste is disabled and tab switches are recorded for review.
            </p>
          </div>
        </section>
      </div>
    );
  }

  if (stage === "result" && submitResult) {
    const feedback = submitResult.feedback;
    const isPassed = submitResult.status === "PASSED";
    const isFlagged = submitResult.status === "FLAGGED" || submitResult.status === "FAILED";

    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`rounded-full px-4 py-1.5 text-sm font-bold ${
                isPassed
                  ? "bg-emerald-500/15 text-emerald-400"
                  : submitResult.status === "FLAGGED"
                    ? "bg-amber-500/15 text-amber-400"
                    : "bg-red-500/15 text-red-400"
              }`}
            >
              {submitResult.status.replace("_", " ")}
              {appealed ? " · Human review requested" : ""}
            </span>
            <span className="text-2xl font-bold text-white">
              {submitResult.score}/100
            </span>
            <span className="text-xs text-slate-400">
              Pass mark: {submitResult.passingScore}
            </span>
          </div>

          {submitResult.badge && (
            <p className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm font-semibold text-emerald-300">
              Badge issued: {submitResult.badge.label} ({submitResult.badge.score})
              {submitResult.badge.topVetted ? " · Top Vetted" : ""}
            </p>
          )}

          {submitResult.status === "FLAGGED" && (
            <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
              This attempt was flagged for human review (
              {feedback.source === "deterministic"
                ? "automated grading unavailable"
                : "integrity check needs review"}
              ). Earned badges are withheld until an admin reviews it.
            </p>
          )}

          {submitResult.cooldownUntil && (
            <p className="mt-4 rounded-xl border border-slate-700 bg-slate-950 p-4 text-sm text-slate-400">
              You can retake this assessment after{" "}
              {new Date(submitResult.cooldownUntil).toLocaleDateString()}.
            </p>
          )}

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-950/70 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-500">Integrity</p>
              <p className="mt-1 text-lg font-bold text-white">
                {submitResult.integrityScore}/100
              </p>
              <p className="text-xs text-slate-500">
                {tabSwitches} tab switch{tabSwitches === 1 ? "" : "es"} · {pasteFlags} paste
                {pasteFlags === 1 ? "" : "s"}
              </p>
            </div>
            <div className="rounded-xl bg-slate-950/70 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-500">Grading</p>
              <p className="mt-1 text-sm font-semibold text-white">
                {feedback.source === "gemini" ? "Gemini rubric review" : "Deterministic rubric scorer"}
              </p>
              {feedback.reason && (
                <p className="mt-1 text-xs text-slate-500">{feedback.reason}</p>
              )}
            </div>
            {feedback.dialectMatch && (
              <div className="rounded-xl bg-slate-950/70 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">Dialect match</p>
                <p className="mt-1 text-sm text-slate-300">{feedback.dialectMatch}</p>
              </div>
            )}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-emerald-400">
                Strengths
              </h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-300">
                {(feedback.strengths.length > 0
                  ? feedback.strengths
                  : ["No specific strengths identified."]
                ).map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-amber-400">
                Gaps to address
              </h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-300">
                {(feedback.gaps.length > 0
                  ? feedback.gaps
                  : ["All rubric criteria were met."]
                ).map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-5 text-sm text-red-400">
              {error}
            </p>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard/assessments"
              className="rounded-full bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
            >
              Back to assessments
            </Link>
            {isFlagged && !appealed && (
              <button
                type="button"
                onClick={() => void handleAppeal()}
                disabled={appealing}
                className="rounded-full border border-amber-500/40 px-6 py-2.5 text-sm font-semibold text-amber-300 transition-colors hover:bg-amber-500/10 disabled:opacity-60"
              >
                {appealing ? "Submitting..." : "Request Human Review"}
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  const question = questions[currentIndex];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {props.title}
          </p>
          <p className="text-sm text-slate-300">
            Question {currentIndex + 1} of {questions.length}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span
            className={`rounded-full px-3 py-1.5 font-mono font-bold ${
              secondsLeft <= 60
                ? "bg-red-500/20 text-red-400"
                : "bg-blue-600/20 text-blue-300"
            }`}
          >
            {formatTime(secondsLeft)}
          </span>
          <span className="rounded-full bg-white/5 px-3 py-1.5 text-slate-400">
            {tabSwitches} tab switch{tabSwitches === 1 ? "" : "es"}
          </span>
          <span className="rounded-full bg-white/5 px-3 py-1.5 text-slate-400">
            {pasteFlags} paste attempt{pasteFlags === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      {(tabSwitches > 0 || pasteFlags > 0) && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-300">
          Integrity events were recorded and may send this attempt to human review.
        </p>
      )}

      {question && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-wide text-blue-400">
            Scenario
          </p>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-300">
            {question.scenario}
          </p>
          <h2 className="mt-6 text-lg font-semibold text-white">{question.prompt}</h2>

          <div className="mt-4 rounded-xl border border-slate-700 bg-slate-950/60 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
              Rubric for this question
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs text-slate-400">
              {question.rubric.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </div>

          <label className="mt-6 flex flex-col gap-2">
            <span className="text-sm font-medium text-slate-300">Your justification</span>
            <textarea
              rows={8}
              value={answers[question.id] ?? ""}
              onChange={(event) =>
                setAnswers((prev) => ({ ...prev, [question.id]: event.target.value }))
              }
              onCopy={(event) => {
                event.preventDefault();
                setPasteFlags((prev) => prev + 1);
              }}
              onPaste={(event) => {
                event.preventDefault();
                setPasteFlags((prev) => prev + 1);
              }}
              placeholder="Write your scenario-specific reasoning against the rubric..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-slate-200 placeholder:text-slate-600 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </label>
        </section>
      )}

      {props.type === "LANGUAGE" && props.audioEnabled && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-300">
            Optional 60-second voice sample
          </h3>
          <p className="mt-2 text-xs text-slate-400">
            {props.voicePrompt ??
              "Record up to 60 seconds in your declared language and dialect."}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {!recording ? (
              <button
                type="button"
                onClick={() => void startRecording()}
                className="rounded-full border border-blue-500/40 bg-blue-600/15 px-5 py-2 text-sm font-semibold text-blue-300 transition-colors hover:bg-blue-600/25"
              >
                {audioBlob ? "Re-record sample" : "Record voice sample"}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecorder}
                className="rounded-full bg-red-600 px-5 py-2 text-sm font-semibold text-white"
              >
                Stop recording ({formatTime(recordSeconds)})
              </button>
            )}
            {recording && (
              <span className="text-xs font-semibold text-red-400">
                Recording... max 60s
              </span>
            )}
          </div>
          {audioUrlPreview && (
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <audio controls src={audioUrlPreview} className="h-9 max-w-full" />
              <button
                type="button"
                onClick={() => {
                  setAudioBlob(null);
                  setAudioUrlPreview(null);
                  setRecordSeconds(0);
                }}
                className="text-xs font-semibold text-red-400 hover:text-red-300"
              >
                Remove
              </button>
            </div>
          )}
          {audioError && <p className="mt-3 text-xs text-amber-400">{audioError}</p>}
        </section>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="flex flex-wrap gap-2">
          {questions.map((q, index) => (
            <button
              key={q.id}
              type="button"
              onClick={() => goToQuestion(index)}
              className={`h-9 w-9 rounded-full text-xs font-semibold transition-colors ${
                index === currentIndex
                  ? "bg-blue-600 text-white"
                  : answers[q.id]
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-white/5 text-slate-400 hover:bg-white/10"
              }`}
            >
              {index + 1}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          {currentIndex > 0 && (
            <button
              type="button"
              onClick={() => goToQuestion(currentIndex - 1)}
              className="rounded-full border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/5"
            >
              Previous
            </button>
          )}
          {currentIndex < questions.length - 1 ? (
            <button
              type="button"
              onClick={() => goToQuestion(currentIndex + 1)}
              className="rounded-full bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleSubmit(false)}
              disabled={submitting}
              className="rounded-full bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
            >
              {submitting ? "Grading..." : "Submit assessment"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

