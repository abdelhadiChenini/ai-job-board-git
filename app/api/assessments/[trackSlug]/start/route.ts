import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getCooldownUntil,
  parseTrackContent,
  pickRandomSubset,
  type SubmittedAnswer,
} from "@/lib/assessments";

export async function POST(
  request: Request,
  context: { params: Promise<{ trackSlug: string }> },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { trackSlug } = await context.params;
  const track = await prisma.assessmentTrack.findUnique({
    where: { slug: trackSlug },
  });

  if (!track || !track.active) {
    return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
  }

  let body: Record<string, unknown> = {};
  try {
    const parsed: unknown = await request.json();
    if (parsed && typeof parsed === "object") body = parsed as Record<string, unknown>;
  } catch {
    body = {};
  }

  const language =
    track.type === "LANGUAGE" && typeof body.language === "string"
      ? body.language.trim().slice(0, 80) || null
      : null;
  const dialect =
    track.type === "LANGUAGE" && typeof body.dialect === "string"
      ? body.dialect.trim().slice(0, 80) || null
      : null;

  const existingAttempts = await prisma.assessmentAttempt.findMany({
    where: { userId: session.user.id, trackId: track.id },
    orderBy: { startedAt: "desc" },
    take: 20,
  });

  const lastFailed = existingAttempts.find((a) => a.status === "FAILED" && a.completedAt);
  if (lastFailed?.completedAt) {
    const cooldownUntil = getCooldownUntil(lastFailed.completedAt, track.cooldownDays);
    if (cooldownUntil > new Date()) {
      return NextResponse.json(
        {
          error: `You can retake this assessment after ${cooldownUntil.toISOString()}.`,
          cooldownUntil: cooldownUntil.toISOString(),
        },
        { status: 429 },
      );
    }
  }

  const activeAttempt = existingAttempts.find((a) => {
    if (a.status !== "IN_PROGRESS") return false;
    const expires = a.startedAt.getTime() + (track.durationMinutes + 10) * 60 * 1000;
    return expires > Date.now();
  });

  const content = parseTrackContent(track.questionsJson);
  if (content.questions.length === 0) {
    return NextResponse.json({ error: "This assessment has no questions configured." }, { status: 503 });
  }

  if (activeAttempt) {
    const answers = Array.isArray(activeAttempt.answersJson)
      ? (activeAttempt.answersJson as unknown as SubmittedAnswer[])
      : [];
    const selectedIds = answers.map((a) => a.questionId);
    const questions = content.questions.filter((q) => selectedIds.includes(q.id));

    return NextResponse.json({
      attemptId: activeAttempt.id,
      startedAt: activeAttempt.startedAt.toISOString(),
      durationMinutes: track.durationMinutes,
      passingScore: track.passingScore,
      type: track.type,
      title: track.title,
      rubric: content.rubric,
      practiceExample: content.practiceExample,
      voicePrompt: content.voicePrompt,
      language: activeAttempt.language,
      dialect: activeAttempt.dialect,
      questions,
    });
  }

  const selected = pickRandomSubset(content.questions, content.sampleSize);
  const answers: SubmittedAnswer[] = selected.map((q) => ({
    questionId: q.id,
    answer: "",
    latencySec: 0,
  }));

  const attempt = await prisma.assessmentAttempt.create({
    data: {
      userId: session.user.id,
      trackId: track.id,
      language,
      dialect,
      status: "IN_PROGRESS",
      answersJson: answers as unknown as Prisma.InputJsonValue,
    },
  });

  return NextResponse.json({
    attemptId: attempt.id,
    startedAt: attempt.startedAt.toISOString(),
    durationMinutes: track.durationMinutes,
    passingScore: track.passingScore,
    type: track.type,
    title: track.title,
    rubric: content.rubric,
    practiceExample: content.practiceExample,
    voicePrompt: content.voicePrompt,
    language: attempt.language,
    dialect: attempt.dialect,
    questions: selected,
  });
}
