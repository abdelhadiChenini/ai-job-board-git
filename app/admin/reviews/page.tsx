import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import ReviewActions from "./ReviewActions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Assessment Reviews | Admin",
};

function prettyJson(value: unknown) {
  if (value === null || value === undefined) return null;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export default async function AssessmentReviewsPage() {
  const attempts = await prisma.assessmentAttempt.findMany({
    where: { status: { in: ["FLAGGED", "APPEALED"] } },
    orderBy: { startedAt: "desc" },
    take: 50,
    include: {
      user: {
        select: {
          email: true,
          expertProfile: { select: { fullName: true } },
        },
      },
      track: { select: { slug: true, title: true, passingScore: true } },
      badges: { select: { label: true, score: true } },
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Assessment Reviews
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Flagged or appealed attempts awaiting human review.
        </p>
      </div>

      {attempts.length === 0 ? (
        <p className="rounded-card border border-slate-800 bg-slate-900 p-8 text-center text-slate-400">
          No pending reviews.
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {attempts.map((attempt) => {
            const feedback = prettyJson(attempt.feedbackJson);
            const answers = prettyJson(attempt.answersJson);
            return (
              <li
                key={attempt.id}
                className="rounded-card border border-slate-800 bg-slate-900 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300">
                        {attempt.status}
                      </span>
                      <h2 className="text-lg font-semibold text-white">
                        {attempt.track.title}
                      </h2>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {attempt.user.expertProfile?.fullName ?? attempt.user.email} ·{" "}
                      {attempt.language}
                      {attempt.dialect ? ` (${attempt.dialect})` : ""} ·{" "}
                      {attempt.startedAt.toLocaleString()}
                    </p>
                    <p className="mt-1 text-xs text-slate-300">
                      Score: {attempt.score ?? "—"} / 100 · Integrity:{" "}
                      {attempt.integrityScore} · Tab switches:{" "}
                      {attempt.tabSwitches} · Paste flags: {attempt.pasteFlags} ·
                      Avg latency: {attempt.avgLatencySec?.toFixed(1) ?? "—"}s
                    </p>
                    {attempt.audioUrl && (
                      <audio controls src={attempt.audioUrl} className="mt-3 h-9 max-w-full" />
                    )}
                  </div>
                  <ReviewActions attemptId={attempt.id} />
                </div>

                {feedback && (
                  <div className="mt-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Feedback
                    </p>
                    <pre className="mt-2 max-h-60 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-300">
                      {feedback}
                    </pre>
                  </div>
                )}
                {answers && (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Submitted answers
                    </summary>
                    <pre className="mt-2 max-h-60 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-300">
                      {answers}
                    </pre>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
