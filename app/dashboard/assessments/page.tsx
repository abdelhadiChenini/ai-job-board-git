import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCooldownUntil, parseTrackContent, VERIFICATION_AVAILABILITY_NOTE } from "@/lib/assessments";
import DashboardSidebar from "../DashboardSidebar";

export const metadata: Metadata = {
  title: "Skill & Language Assessments",
};

export const dynamic = "force-dynamic";

export default async function AssessmentsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login?callbackUrl=/dashboard/assessments");
  }

  const [tracks, attempts, badges] = await Promise.all([
    prisma.assessmentTrack.findMany({
      where: { active: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.assessmentAttempt.findMany({
      where: { userId: session.user.id },
      orderBy: { startedAt: "desc" },
      take: 30,
    }),
    prisma.verificationBadge.findMany({
      where: { userId: session.user.id },
      orderBy: { issuedAt: "desc" },
    }),
  ]);

  const now = new Date();

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
      <DashboardSidebar />
      <main className="min-w-0 flex-1 space-y-8">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-400">
            Skill &amp; Language Verification
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">
            Earn verified badges
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Complete an asynchronous, timed assessment to verify your skills and
            language/dialect proficiency. Every attempt is graded against a
            published rubric, with optional human review for flagged submissions.
          </p>
        </section>

        {badges.length > 0 && (
          <section className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-6">
            <h2 className="text-lg font-bold text-white">Your badges</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {badges.map((badge) => (
                <span
                  key={badge.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300"
                >
                  <span aria-hidden="true">✓</span>
                  {badge.targetType === "LANGUAGE" ? "Language" : "Skill"}: {badge.label}
                  <span className="text-emerald-500">{badge.score}</span>
                  {badge.topVetted && (
                    <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                      Top Vetted
                    </span>
                  )}
                </span>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-4">
          <h2 className="text-lg font-bold text-white">Available assessments</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {tracks.map((track) => {
              const content = parseTrackContent(track.questionsJson);
              const trackAttempts = attempts.filter((a) => a.trackId === track.id);
              const lastFailed = trackAttempts.find(
                (a) => a.status === "FAILED" && a.completedAt,
              );
              const cooldownUntil = lastFailed?.completedAt
                ? getCooldownUntil(lastFailed.completedAt, track.cooldownDays)
                : null;
              const inCooldown = Boolean(cooldownUntil && cooldownUntil > now);
              const passed = trackAttempts.some((a) => a.status === "PASSED");
              const latest = trackAttempts[0];

              return (
                <article
                  key={track.id}
                  className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/50 p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="rounded-full bg-slate-800 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-300">
                        {track.type === "LANGUAGE" ? "Language" : "Skill"}
                      </span>
                      <h3 className="mt-3 text-lg font-semibold text-white">
                        {track.title}
                      </h3>
                    </div>
                    {passed && (
                      <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-400">
                        Verified
                      </span>
                    )}
                  </div>
                  <p className="mt-2 flex-1 text-sm text-slate-400">
                    {track.description}
                  </p>
                  {track.type === "LANGUAGE" && (
                    <p className="mt-2 text-xs text-slate-500">{VERIFICATION_AVAILABILITY_NOTE}</p>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-400">
                    <span className="rounded-full bg-white/5 px-2.5 py-1">
                      {track.durationMinutes} min
                    </span>
                    <span className="rounded-full bg-white/5 px-2.5 py-1">
                      {Math.min(content.sampleSize, content.questions.length)} questions
                    </span>
                    <span className="rounded-full bg-white/5 px-2.5 py-1">
                      Pass ≥ {track.passingScore}
                    </span>
                    {track.type === "LANGUAGE" && (
                      <span className="rounded-full bg-white/5 px-2.5 py-1">
                        Optional voice sample
                      </span>
                    )}
                  </div>
                  {latest && (
                    <p className="mt-3 text-xs text-slate-500">
                      Latest: {latest.status.toLowerCase()}
                      {latest.score !== null ? ` · ${latest.score}/100` : ""}
                    </p>
                  )}
                  {inCooldown && cooldownUntil && (
                    <p className="mt-2 text-xs text-amber-400">
                      Retake available after {cooldownUntil.toLocaleDateString()}
                    </p>
                  )}
                  <Link
                    href={`/dashboard/assessments/${track.slug}`}
                    className="mt-5 inline-flex items-center justify-center rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
                  >
                    {inCooldown ? "View criteria" : passed ? "Retake assessment" : "Start assessment"}
                  </Link>
                </article>
              );
            })}
          </div>
        </section>

        {attempts.length > 0 && (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
            <h2 className="text-lg font-bold text-white">Recent attempts</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-xs uppercase tracking-wide text-slate-500">
                    <th className="pb-3 pr-4 font-semibold">Assessment</th>
                    <th className="pb-3 pr-4 font-semibold">Status</th>
                    <th className="pb-3 pr-4 font-semibold">Score</th>
                    <th className="pb-3 pr-4 font-semibold">Integrity</th>
                    <th className="pb-3 font-semibold">Started</th>
                  </tr>
                </thead>
                <tbody>
                  {attempts.slice(0, 10).map((attempt) => {
                    const track = tracks.find((t) => t.id === attempt.trackId);
                    return (
                      <tr key={attempt.id} className="border-t border-slate-700/60">
                        <td className="py-3 pr-4 text-slate-200">
                          <Link
                            href={`/dashboard/assessments/${track?.slug ?? ""}`}
                            className="hover:text-blue-400"
                          >
                            {track?.title ?? "Assessment"}
                          </Link>
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                              attempt.status === "PASSED"
                                ? "bg-emerald-500/15 text-emerald-400"
                                : attempt.status === "FLAGGED" || attempt.status === "APPEALED"
                                  ? "bg-amber-500/15 text-amber-400"
                                  : attempt.status === "FAILED"
                                    ? "bg-red-500/15 text-red-400"
                                    : "bg-slate-500/15 text-slate-300"
                            }`}
                          >
                            {attempt.status.replace("_", " ")}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-slate-300">
                          {attempt.score ?? "—"}
                        </td>
                        <td className="py-3 pr-4 text-slate-300">
                          {attempt.integrityScore ?? "—"}
                        </td>
                        <td className="py-3 text-slate-400">
                          {attempt.startedAt.toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
