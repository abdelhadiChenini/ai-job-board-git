"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type ReviewActionsProps = { attemptId: string };

export default function ReviewActions({ attemptId }: ReviewActionsProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const submit = (decision: "APPROVE" | "REJECT") => {
    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch("/api/admin/assessments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ attemptId, decision }),
        });
        const data = await response.json();
        if (!response.ok) {
          setError(data.error ?? "Failed to update review.");
          return;
        }
        router.refresh();
      } catch {
        setError("Network error. Please try again.");
      }
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => submit("APPROVE")}
          className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
        >
          Approve &amp; issue badge
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => submit("REJECT")}
          className="rounded-xl bg-rose-600/80 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-500 disabled:opacity-50"
        >
          Reject
        </button>
      </div>
      {error && <p className="text-xs text-rose-400">{error}</p>}
    </div>
  );
}
