import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCooldownUntil, parseTrackContent } from "@/lib/assessments";
import { isR2Configured } from "@/lib/r2";
import DashboardSidebar from "../../DashboardSidebar";
import AssessmentRunner from "./AssessmentRunner";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ trackSlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { trackSlug } = await params;
  const track = await prisma.assessmentTrack.findUnique({
    where: { slug: trackSlug },
    select: { title: true, description: true },
  });
  if (!track) return { title: "Assessment Not Found" };
  return { title: track.title, description: track.description };
}

export default async function AssessmentTrackPage({ params }: Props) {
  const { trackSlug } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect(`/login?callbackUrl=/dashboard/assessments/${trackSlug}`);
  }

  const track = await prisma.assessmentTrack.findUnique({
    where: { slug: trackSlug },
  });
  if (!track || !track.active) {
    notFound();
  }

  const content = parseTrackContent(track.questionsJson);
  const attempts = await prisma.assessmentAttempt.findMany({
    where: { userId: session.user.id, trackId: track.id },
    orderBy: { startedAt: "desc" },
    take: 20,
    select: { status: true, completedAt: true },
  });

  const lastFailed = attempts.find((a) => a.status === "FAILED" && a.completedAt);
  const cooldownUntil =
    lastFailed?.completedAt
      ? getCooldownUntil(lastFailed.completedAt, track.cooldownDays)
      : null;

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
      <DashboardSidebar />
      <div className="mx-auto w-full max-w-4xl">
        <AssessmentRunner
          slug={track.slug}
          title={track.title}
          description={track.description}
          type={track.type}
          durationMinutes={track.durationMinutes}
          passingScore={track.passingScore}
          cooldownDays={track.cooldownDays}
          rubric={content.rubric}
          practiceExample={content.practiceExample}
          languageOptions={
            content.languageOptions ?? [
              { language: "Arabic", dialects: ["MSA", "Maghrebi", "Egyptian", "Gulf"] },
              { language: "French", dialects: [] },
              { language: "English", dialects: [] },
            ]
          }
          voicePrompt={content.voicePrompt}
          audioEnabled={isR2Configured()}
          cooldownUntil={
            cooldownUntil && cooldownUntil > new Date() ? cooldownUntil.toISOString() : null
          }
          passedAlready={attempts.some((a) => a.status === "PASSED")}
        />
      </div>
    </div>
  );
}
