import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCooldownUntil, parseTrackContent } from "@/lib/assessments";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const [tracks, attempts, badges] = await Promise.all([
    prisma.assessmentTrack.findMany({
      where: { active: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.assessmentAttempt.findMany({
      where: { userId: session.user.id },
      orderBy: { startedAt: "desc" },
      take: 50,
      select: {
        id: true,
        trackId: true,
        status: true,
        score: true,
        startedAt: true,
        completedAt: true,
        language: true,
        dialect: true,
      },
    }),
    prisma.verificationBadge.findMany({
      where: { userId: session.user.id },
      orderBy: { issuedAt: "desc" },
    }),
  ]);

  const trackSummaries = tracks.map((track) => {
    const content = parseTrackContent(track.questionsJson);
    const trackAttempts = attempts.filter((a) => a.trackId === track.id);
    const lastFailed = trackAttempts.find((a) => a.status === "FAILED" && a.completedAt);
    const cooldownUntil =
      lastFailed?.completedAt
        ? getCooldownUntil(lastFailed.completedAt, track.cooldownDays).toISOString()
        : null;
    const passed = trackAttempts.some((a) => a.status === "PASSED");
    const inProgress = trackAttempts.find((a) => a.status === "IN_PROGRESS");

    return {
      id: track.id,
      slug: track.slug,
      type: track.type,
      title: track.title,
      description: track.description,
      durationMinutes: track.durationMinutes,
      passingScore: track.passingScore,
      cooldownDays: track.cooldownDays,
      questionCount: Math.min(content.sampleSize, content.questions.length),
      hasLanguageOptions: Boolean(content.languageOptions?.length),
      passed,
      inProgressAttemptId: inProgress?.id ?? null,
      cooldownUntil: cooldownUntil && new Date(cooldownUntil) > new Date() ? cooldownUntil : null,
      latestStatus: trackAttempts[0]?.status ?? null,
      latestScore: trackAttempts[0]?.score ?? null,
    };
  });

  return NextResponse.json({
    tracks: trackSummaries,
    badges,
    attempts: attempts.slice(0, 15),
  });
}
