"use client";

import { useState } from "react";
import { cardClass, primaryBtn, subtleBtn } from "../ui";

type DigestResponse = {
  message?: string;
  error?: string;
  sent?: number;
  failed?: number;
  eligible?: number;
  wouldSend?: number;
  dryRun?: boolean;
};

type Pending = "test" | "run" | null;

export function WeeklyDigestCard() {
  const [pending, setPending] = useState<Pending>(null);
  const [status, setStatus] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  async function call(action: "test" | "run") {
    setPending(action);
    setStatus(null);

    try {
      const response = await fetch("/api/admin/newsletter/weekly-digest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await response.json()) as DigestResponse;

      if (!response.ok) {
        setStatus({
          tone: "error",
          text: data.error ?? "The weekly digest request failed.",
        });
        return;
      }

      setStatus({
        tone: "success",
        text: data.message ?? "Weekly digest request completed.",
      });
    } catch {
      setStatus({
        tone: "error",
        text: "Network error while running the weekly digest.",
      });
    } finally {
      setPending(null);
    }
  }

  function handleRun() {
    const confirmed = window.confirm(
      "Send the personalized weekly digest to every eligible expert now? This cannot be undone.",
    );
    if (!confirmed) return;
    void call("run");
  }

  return (
    <section className={cardClass}>
      <div className="mb-5 flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-white">Weekly Digest</h2>
        <p className="text-sm text-slate-400">
          Sends the personalized opportunity digest to experts who are opted in
          and have not received one in the last 6 days. Use the test button to
          inspect the exact email in your own inbox first.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void call("test")}
          disabled={pending !== null}
          className={subtleBtn}
        >
          {pending === "test" ? "Sending test…" : "Send Test Digest to Me"}
        </button>
        <button
          type="button"
          onClick={handleRun}
          disabled={pending !== null}
          className={primaryBtn}
        >
          {pending === "run" ? "Running digest…" : "Run Weekly Digest Now"}
        </button>
      </div>

      {status && (
        <p
          role="status"
          aria-live="polite"
          className={`mt-4 rounded-xl border px-4 py-3 text-sm font-medium ${
            status.tone === "success"
              ? "border-emerald-500/40 bg-emerald-950/60 text-emerald-200"
              : "border-red-500/40 bg-red-950/60 text-red-200"
          }`}
        >
          {status.text}
        </p>
      )}
    </section>
  );
}

export default WeeklyDigestCard;
