import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  computeIntegrityScore,
  getCooldownUntil,
  gradeDeterministically,
  isIntegrityClean,
  parseSubmittedAnswers,
  parseTrackContent,
  type SubmittedAnswer,
} from "@/lib/assessments";
import { gradeWithOpenAI } from "@/lib/grading";
import { issueBadgeForAttempt } from "@/lib/badges";

function isAllowedAudioUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const parsed = new URL(value.trim());
    const publicBase = process.env.R2_PUBLIC_URL?.trim();
    if (!publicBase) return null;
    const allowedHost = new URL(publicBase).hostname;
    if (parsed.protocol !== "https:" || parsed.hostname !== allowedHost) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ trackSlug: string }> },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { trackSlug } = await context.params;
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object") {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const attemptId = typeof body.attemptId === "string" ? body.attemptId : "";
  if (!attemptId) {
    return NextResponse.json({ error: "Missing attemptId." }, { status: 400 });
  }

  const track = await prisma.assessmentTrack.findUnique({ where: { slug: trackSlug } });
  if (!track || !track.active) {
    return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
  }

  const attempt = await prisma.assessmentAttempt.findFirst({
    where: { id: attemptId, userId: session.user.id, trackId: track.id, status: "IN_PROGRESS" },
  });
  if (!attempt) {
    return NextResponse.json(
      { error: "No active attempt found for this assessment." },
      { status: 404 },
    );
  }

  const content = parseTrackContent(track.questionsJson);
  const initialAnswers = Array.isArray(attempt.answersJson)
    ? (attempt.answersJson as unknown as SubmittedAnswer[])
    : [];
  const selectedIds = initialAnswers.map((a) => a.questionId);
  const questions = selectedIds
    .map((id) => content.questions.find((q) => q.id === id))
    .filter((q): q is NonNullable<typeof q> => Boolean(q));

  if (questions.length === 0) {
    return NextResponse.json({ error: "Assessment questions are unavailable." }, { status: 503 });
  }

  const answers = parseSubmittedAnswers(body.answers);
  const byId = new Map(answers.map((a) => [a.questionId, a]));
  const normalizedAnswers: SubmittedAnswer[] = questions.map((q) => ({
    questionId: q.id,
    answer: byId.get(q.id)?.answer ?? "",
    latencySec: byId.get(q.id)?.latencySec ?? 0,
  }));

  const tabSwitches = Math.max(0, Math.min(100, Math.floor(Number(body.tabSwitches) || 0)));
  const pasteFlags = Math.max(0, Math.min(100, Math.floor(Number(body.pasteFlags) || 0)));
  const avgLatencyRaw = Number(body.avgLatencySec);
  const avgLatencySec =
    Number.isFinite(avgLatencyRaw) && avgLatencyRaw >= 0
      ? Math.round(Math.min(3600, avgLatencyRaw) * 10) / 10
      : null;
  const audioUrl = isAllowedAudioUrl(body.audioUrl);
  const audioDurationRaw = Number(body.audioDurationSec);
  const audioDurationSec =
    Number.isFinite(audioDurationRaw) && audioDurationRaw >= 0 && audioDurationRaw <= 61
      ? Math.round(audioDurationRaw)
      : null;

  const integrityScore = computeIntegrityScore(tabSwitches, pasteFlags);
  const clean = isIntegrityClean(tabSwitches, pasteFlags);

  const outcome = await gradeWithOpenAI({
    trackTitle: track.title,
    type: track.type,
    rubric: content.rubric,
    questions,
    answers: normalizedAnswers,
    language: attempt.language,
    dialect: attempt.dialect,
    audioUrl,
  });
  const grade =
    outcome.source === "openai"
      ? outcome.result
      : gradeDeterministically(questions, normalizedAnswers, attempt.language, attempt.dialect);

  let status: "PASSED" | "FAILED" | "FLAGGED";
  if (outcome.flagged || !clean) {
    status = "FLAGGED";
  } else if (grade.score >= track.passingScore) {
    status = "PASSED";
  } else {
    status = "FAILED";
  }

  let badge = null;
  if (status === "PASSED") {
    badge = await issueBadgeForAttempt({
      userId: session.user.id,
      track,
      attempt,
      score: grade.score,
    });
  }

  const cooldownUntil =
    status === "FAILED"
      ? getCooldownUntil(new Date(), track.cooldownDays).toISOString()
      : null;

  const feedback = {
    ...grade,
    source: outcome.source,
    reason: outcome.reason ?? null,
    integrityScore,
    integrityClean: clean,
    passingScore: track.passingScore,
    cooldownUntil,
  };

  await prisma.assessmentAttempt.update({
    where: { id: attempt.id },
    data: {
      status,
      score: grade.score,
      integrityScore,
      tabSwitches,
      pasteFlags,
      avgLatencySec,
      answersJson: normalizedAnswers as unknown as Prisma.InputJsonValue,
      audioUrl,
      audioDurationSec,
      feedbackJson: feedback as unknown as Prisma.InputJsonValue,
      completedAt: new Date(),
    },
  });

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/assessments");
  revalidatePath("/experts");
  revalidatePath("/admin/reviews");

  return NextResponse.json({
    attemptId: attempt.id,
    status,
    score: grade.score,
    integrityScore,
    integrityClean: clean,
    passingScore: track.passingScore,
    feedback,
    badge,
    cooldownUntil,
  });
}
