"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Modal from "../Modal";
import RichTextEditor from "../pages/RichTextEditor";
import AIAssistantButton from "@/components/admin/AIAssistantButton";
import { cardClass, inputClass, primaryBtn, subtleBtn } from "../ui";

type ApiOpportunity = {
  id: string;
  title: string;
  description: string;
  aiLabName: string;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  tags: unknown;
  affiliateUrl: string;
  category: string | null;
  region: string | null;
  badge: string | null;
  platformId: string;
  platform: { id: string; name: string; slug: string };
  createdAt: string;
  updatedAt: string;
};

type ApiPlatform = { id: string; name: string; slug: string };

type Toast = {
  id: number;
  tone: "success" | "error";
  message: string;
};

type ShareStatus = {
  lastSharedAt: string | null;
  lastTemplateId: string | null;
  sharedBefore: boolean;
  withinCooldown: boolean;
  cooldownRemainingMinutes: number;
  todayCount: number;
  recommendedDailyShares: number;
};

type ShareDraft = {
  templateId: string;
  templateLabel: string;
  linkedinText: string;
  xText: string;
};

const toastTone = {
  success: "border-emerald-500/40 bg-emerald-950/90 text-emerald-200",
  error: "border-red-500/40 bg-red-950/90 text-red-200",
} as const;

type ApiCategory = { id: string; name: string };

type FormState = {
  title: string;
  aiLabName: string;
  description: string;
  affiliateUrl: string;
  currency: string;
  salaryMin: string;
  salaryMax: string;
  platformId: string;
  tags: string;
  category: string;
  region: string;
  badge: string;
};

function toForm(
  values: Partial<FormState> & { platformId: string },
): FormState {
  return {
    title: values.title ?? "",
    aiLabName: values.aiLabName ?? "",
    description: values.description ?? "",
    affiliateUrl: values.affiliateUrl ?? "",
    currency: values.currency ?? "USD",
    salaryMin: values.salaryMin ?? "",
    salaryMax: values.salaryMax ?? "",
    platformId: values.platformId,
    tags: values.tags ?? "",
    category: values.category ?? "",
    region: values.region ?? "",
    badge: values.badge ?? "",
  };
}

function parseTags(value: string): string[] {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function tagsLabel(tags: unknown): string {
  return Array.isArray(tags) ? tags.join(", ") : "";
}

export function OpportunityTable({
  categories = [],
  opportunities = [],
  currentPage = 1,
  totalPages = 1,
  totalCount,
}: {
  categories?: ApiCategory[];
  opportunities?: ApiOpportunity[];
  currentPage?: number;
  totalPages?: number;
  totalCount?: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [records, setRecords] = useState<ApiOpportunity[]>(opportunities);
  const [platforms, setPlatforms] = useState<ApiPlatform[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tableError, setTableError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ApiOpportunity | null>(null);
  const [form, setForm] = useState<FormState>(() =>
    toForm({ platformId: "" }),
  );
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<ApiOpportunity | null>(null);
  const [shareDraft, setShareDraft] = useState<ShareDraft | null>(null);
  const [shareStatus, setShareStatus] = useState<ShareStatus | null>(null);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareSending, setShareSending] = useState(false);
  const [shareToLinkedin, setShareToLinkedin] = useState(true);
  const [shareToX, setShareToX] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextToastId = useRef(0);

  const total = totalCount ?? records.length;

  const pushToast = useCallback((tone: Toast["tone"], text: string) => {
    const id = nextToastId.current++;
    setToasts((current) => [...current, { id, tone, message: text }]);
    setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 6000);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setTableError(null);
    try {
      const response = await fetch("/api/admin/platforms");
      const platformData: unknown = await response.json();

      if (!response.ok) {
        setLoadError(
          (platformData as { error?: string } | null)?.error ??
            "Failed to load platforms.",
        );
        return;
      }

      setPlatforms(Array.isArray(platformData) ? (platformData as ApiPlatform[]) : []);
    } catch {
      setLoadError("Network error while loading data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setRecords(opportunities);
  }, [opportunities]);

  const goToPage = (page: number) => {
    if (page < 1 || page > totalPages || page === currentPage) return;
    router.push(page === 1 ? pathname : `${pathname}?page=${page}`);
  };

  const setField = (field: keyof FormState) => (
    event: FormEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const value = event.currentTarget.value;
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const openCreate = () => {
    setEditing(null);
    setForm(toForm({ platformId: platforms[0]?.id ?? "" }));
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (record: ApiOpportunity) => {
    setEditing(record);
    setForm(
      toForm({
        title: record.title,
        aiLabName: record.aiLabName,
        description: record.description,
        affiliateUrl: record.affiliateUrl,
        currency: record.currency,
        salaryMin: record.salaryMin?.toString() ?? "",
        salaryMax: record.salaryMax?.toString() ?? "",
        platformId: record.platformId,
        tags: tagsLabel(record.tags),
        category: record.category ?? "",
        region: record.region ?? "",
        badge: record.badge ?? "",
      }),
    );
    setFormError(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    setFormError(null);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setFormError(null);

    const payload: Record<string, unknown> = {
      title: form.title.trim(),
      aiLabName: form.aiLabName.trim(),
      description: form.description,
      affiliateUrl: form.affiliateUrl.trim(),
      currency: form.currency.trim() || "USD",
      salaryMin: form.salaryMin === "" ? null : Number(form.salaryMin),
      salaryMax: form.salaryMax === "" ? null : Number(form.salaryMax),
      platformId: form.platformId,
      tags: parseTags(form.tags),
      category: form.category.trim(),
      region: form.region.trim(),
      badge: form.badge || null,
    };
    if (editing) payload.id = editing.id;

    try {
      const response = await fetch("/api/admin/opportunities", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data: unknown = await response.json();

      if (!response.ok) {
        setFormError(
          (data as { error?: string } | null)?.error ?? "Something went wrong.",
        );
        return;
      }

      router.refresh();
      closeModal();
    } catch {
      setFormError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (record: ApiOpportunity) => {
    if (!window.confirm(`Delete the opportunity "${record.title}"?`)) return;
    setBusy(true);
    setTableError(null);
    try {
      const response = await fetch(
        `/api/admin/opportunities?id=${encodeURIComponent(record.id)}`,
        { method: "DELETE" },
      );
      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setTableError(
          (data as { error?: string } | null)?.error ??
            "Could not delete opportunity.",
        );
        return;
      }
      router.refresh();
    } catch {
      setTableError("Network error while deleting the opportunity.");
    } finally {
      setBusy(false);
    }
  };

  const closeShareModal = () => {
    setShareModalOpen(false);
    setShareTarget(null);
    setShareDraft(null);
    setShareStatus(null);
    setShareLoading(false);
    setShareSending(false);
  };

  const openShareModal = async (record: ApiOpportunity) => {
    setShareTarget(record);
    setShareModalOpen(true);
    setShareLoading(true);
    setShareDraft(null);
    setShareStatus(null);
    setShareToLinkedin(true);
    setShareToX(true);
    try {
      const response = await fetch(
        `/api/opportunities/${encodeURIComponent(record.id)}/social`,
        { method: "GET" },
      );
      const data = (await response.json().catch(() => null)) as
        | { draft?: ShareDraft; status?: ShareStatus; error?: string }
        | null;
      if (!response.ok || !data?.draft || !data?.status) {
        pushToast("error", data?.error ?? "Could not prepare social draft.");
        closeShareModal();
        return;
      }
      setShareDraft(data.draft);
      setShareStatus(data.status);
    } catch {
      pushToast("error", "Network error while preparing the social draft.");
      closeShareModal();
    } finally {
      setShareLoading(false);
    }
  };

  const shuffleShareDraft = async () => {
    if (!shareTarget) return;
    setShareLoading(true);
    try {
      const response = await fetch(
        `/api/opportunities/${encodeURIComponent(shareTarget.id)}/social`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "preview",
            avoidTemplateId: shareDraft?.templateId ?? shareStatus?.lastTemplateId ?? null,
          }),
        },
      );
      const data = (await response.json().catch(() => null)) as
        | { draft?: ShareDraft; status?: ShareStatus; error?: string }
        | null;
      if (!response.ok || !data?.draft) {
        pushToast("error", data?.error ?? "Could not shuffle draft.");
        return;
      }
      setShareDraft(data.draft);
      if (data.status) setShareStatus(data.status);
    } catch {
      pushToast("error", "Network error while shuffling draft.");
    } finally {
      setShareLoading(false);
    }
  };

  const sendShare = async (force = false) => {
    if (!shareTarget || !shareDraft) return;
    if (!shareToLinkedin && !shareToX) {
      pushToast("error", "Select at least one platform to share to.");
      return;
    }
    setShareSending(true);
    setSharingId(shareTarget.id);
    try {
      const response = await fetch(
        `/api/opportunities/${encodeURIComponent(shareTarget.id)}/social`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "send",
            linkedinText: shareDraft.linkedinText,
            xText: shareDraft.xText,
            shareToLinkedin,
            shareToX,
            templateId: shareDraft.templateId,
            force,
          }),
        },
      );
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; code?: string; status?: ShareStatus }
        | null;

      if (!response.ok) {
        if (data?.code === "ALREADY_SHARED" && !force) {
          const confirmed = window.confirm(
            "This job was already shared before. Share it again anyway?",
          );
          if (confirmed) {
            setShareSending(false);
            setSharingId(null);
            await sendShare(true);
            return;
          }
        }
        pushToast("error", data?.error ?? "Could not share opportunity.");
        return;
      }

      pushToast("success", `"${shareTarget.title}" sent to socials.`);
      closeShareModal();
    } catch {
      pushToast("error", "Network error while sharing the opportunity.");
    } finally {
      setShareSending(false);
      setSharingId(null);
    }
  };

  const salaryLabel = (record: ApiOpportunity) => {
    if (record.salaryMin == null && record.salaryMax == null) return "ΓÇö";
    const min = record.salaryMin == null ? "" : `${record.salaryMin}`;
    const max = record.salaryMax == null ? "" : `${record.salaryMax}`;
    return `${record.currency} ${min}${min && max ? " ΓÇô " : ""}${max}`.trim();
  };

  return (
    <section className={cardClass}>
      <div className="mb-4 flex items-center justify-between gap-4">
        <p className="text-sm text-slate-400">
          {total} {total === 1 ? "opportunity" : "opportunities"}
        </p>
        <button type="button" onClick={openCreate} className={primaryBtn}>
          + Create New
        </button>
      </div>

      {loadError && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          <span>{loadError}</span>
          <button type="button" onClick={() => void load()} className={subtleBtn}>
            Retry
          </button>
        </div>
      )}

      {tableError && (
        <p role="alert" className="mb-4 text-sm text-red-400">
          {tableError}
        </p>
      )}

      {records.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">
          {loading
            ? "Fetching opportunitiesΓÇª"
            : "No opportunities yet. Click ΓÇ£Create NewΓÇ¥ to add one."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wide text-slate-500">
                <th className="pb-3 pr-4 font-semibold">Title</th>
                <th className="pb-3 pr-4 font-semibold">Platform</th>
                <th className="pb-3 pr-4 font-semibold">AI lab</th>
                <th className="pb-3 pr-4 font-semibold">Salary</th>
                <th className="pb-3 pr-4 font-semibold">Tags</th>
                <th className="pb-3 font-semibold">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.id} className="border-t border-slate-700/60">
                  <td className="py-3 pr-4 text-white">{record.title}</td>
                  <td className="py-3 pr-4 text-slate-300">
                    {record.platform.name}
                  </td>
                  <td className="py-3 pr-4 text-slate-400">
                    {record.aiLabName || "ΓÇö"}
                  </td>
                  <td className="py-3 pr-4 text-slate-300">
                    {salaryLabel(record)}
                  </td>
                  <td className="py-3 pr-4 text-slate-400">
                    {tagsLabel(record.tags) || "ΓÇö"}
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void openShareModal(record)}
                      disabled={sharingId === record.id}
                      className="mr-3 text-sm font-semibold text-emerald-400 hover:text-emerald-300 disabled:opacity-60"
                    >
                      {sharingId === record.id ? "Sharing…" : "Share to Socials"}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(record)}
                      className="mr-3 text-sm font-semibold text-blue-400 hover:text-blue-300"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(record)}
                      disabled={busy}
                      className="text-sm font-semibold text-red-400 hover:text-red-300 disabled:opacity-60"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between gap-4">
          <p className="text-sm text-slate-400">
            Page {currentPage} of {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage <= 1 || busy}
              className={subtleBtn}
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage >= totalPages || busy}
              className={subtleBtn}
            >
              Next
            </button>
          </div>
        </div>
      )}

      <Modal
        open={shareModalOpen}
        title={shareTarget ? `Share "${shareTarget.title}"` : "Share to socials"}
        onClose={closeShareModal}
      >
        <div className="flex flex-col gap-4">
          {shareStatus && (
            <div className="rounded-xl border border-slate-700 bg-slate-900/40 px-4 py-3 text-sm text-slate-300">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>
                  Today: <span className="font-semibold text-white">{shareStatus.todayCount}/{shareStatus.recommendedDailyShares}</span> recommended shares
                </span>
                {shareStatus.lastSharedAt && (
                  <span className="text-amber-300">
                    Last shared: {new Date(shareStatus.lastSharedAt).toLocaleString()}
                  </span>
                )}
              </div>
              {shareStatus.withinCooldown && (
                <p className="mt-2 text-amber-300">
                  Cooldown: this job was shared recently. Wait about {shareStatus.cooldownRemainingMinutes} min to avoid burst-posting.
                </p>
              )}
              {shareStatus.sharedBefore && !shareStatus.withinCooldown && (
                <p className="mt-2 text-amber-300">This job has been shared before. Double-check before sending again.</p>
              )}
            </div>
          )}

          {shareLoading && !shareDraft ? (
            <p className="text-sm text-slate-400">Generating draft…</p>
          ) : shareDraft ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs uppercase tracking-wide text-slate-500">
                  Style: <span className="text-slate-300">{shareDraft.templateLabel}</span>
                </p>
                <button type="button" onClick={() => void shuffleShareDraft()} disabled={shareLoading || shareSending} className={subtleBtn}>
                  {shareLoading ? "Shuffling…" : "Shuffle style"}
                </button>
              </div>

              <label className="flex items-center gap-2 text-sm font-medium text-slate-200">
                <input type="checkbox" checked={shareToLinkedin} onChange={(e) => setShareToLinkedin(e.target.checked)} />
                LinkedIn draft
              </label>
              <textarea
                value={shareDraft.linkedinText}
                onChange={(e) => setShareDraft((prev) => prev ? { ...prev, linkedinText: e.target.value } : prev)}
                rows={7}
                className={inputClass}
                disabled={!shareToLinkedin}
              />
              <p className="text-xs text-slate-500">{shareDraft.linkedinText.length} characters</p>

              <label className="flex items-center gap-2 text-sm font-medium text-slate-200">
                <input type="checkbox" checked={shareToX} onChange={(e) => setShareToX(e.target.checked)} />
                X draft
              </label>
              <textarea
                value={shareDraft.xText}
                onChange={(e) => setShareDraft((prev) => prev ? { ...prev, xText: e.target.value } : prev)}
                rows={5}
                className={inputClass}
                disabled={!shareToX}
              />
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className={shareDraft.xText.length > 260 ? "text-red-400" : "text-slate-500"}>
                  {shareDraft.xText.length}/260 characters
                </span>
                {shareDraft.xText.length > 260 && <span className="text-red-400">X draft is over 260 characters.</span>}
              </div>

              <div className="flex gap-3">
                <button type="button" onClick={() => void sendShare(false)} disabled={shareSending || shareLoading} className={primaryBtn}>
                  {shareSending ? "Sending…" : "Send to Make"}
                </button>
                <button type="button" onClick={closeShareModal} disabled={shareSending} className={subtleBtn}>
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-red-400">Could not load a draft.</p>
          )}
        </div>
      </Modal>

      <Modal
        open={modalOpen}
        title={editing ? `Edit "${editing.title}"` : "Create a new opportunity"}
        onClose={closeModal}
      >
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-300">
              Title
              <input
                type="text"
                required
                value={form.title}
                onChange={setField("title")}
                placeholder="AI Training Data Annotator"
                className={inputClass}
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-300">
              Platform
              <select
                required
                value={form.platformId}
                onChange={setField("platformId")}
                className={inputClass}
              >
                {platforms.length === 0 && <option value="">No platforms yet</option>}
                {platforms.map((platform) => (
                  <option key={platform.id} value={platform.id}>
                    {platform.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-300">
              AI lab name
              <input
                type="text"
                value={form.aiLabName}
                onChange={setField("aiLabName")}
                placeholder="OpenAI"
                className={inputClass}
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-300">
              Affiliate URL
              <input
                type="url"
                value={form.affiliateUrl}
                onChange={setField("affiliateUrl")}
                placeholder="https://ΓÇª"
                className={inputClass}
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-300">
              Category
              <select
                value={form.category}
                onChange={setField("category")}
                className={inputClass}
              >
                <option value="">
                  {categories.length === 0
                    ? "No categories available - please add one in the Categories tab."
                    : "Select a category..."}
                </option>
                {categories.map((category) => (
                  <option key={category.id} value={category.name}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-300">
              Region
              <input
                type="text"
                value={form.region}
                onChange={setField("region")}
                placeholder="Remote / Global"
                className={inputClass}
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-300">
                Salary min
                <input
                  type="number"
                  value={form.salaryMin}
                  onChange={setField("salaryMin")}
                  placeholder="30000"
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-300">
                Salary max
                <input
                  type="number"
                  value={form.salaryMax}
                  onChange={setField("salaryMax")}
                  placeholder="80000"
                  className={inputClass}
                />
              </label>
            </div>

            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-300">
              Currency
              <input
                type="text"
                value={form.currency}
                onChange={setField("currency")}
                placeholder="USD"
                className={inputClass}
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-300 sm:col-span-2">
              Tags (comma separated)
              <input
                type="text"
                value={form.tags}
                onChange={setField("tags")}
                placeholder="Remote, Full-time, Data"
                className={inputClass}
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-300 sm:col-span-2">
              Highlight Badge
              <select value={form.badge} onChange={setField("badge")} className={inputClass}>
                <option value="">None</option>
                <option value="New">New</option>
                <option value="Trending">Trending</option>
              </select>
            </label>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-slate-300">
              Description
            </label>
            <AIAssistantButton
              contextType="opportunity"
              onGenerate={(html) =>
                setForm((prev) => ({ ...prev, description: html }))
              }
            />
            <RichTextEditor
              value={form.description}
              onChange={(html) =>
                setForm((prev) => ({ ...prev, description: html }))
              }
            />
          </div>

          {formError && (
            <p role="alert" className="text-sm text-red-400">
              {formError}
            </p>
          )}

          <div className="flex gap-3">
            <button type="submit" disabled={busy} className={primaryBtn}>
              {busy ? "SavingΓÇª" : editing ? "Save changes" : "Create opportunity"}
            </button>
            <button
              type="button"
              onClick={closeModal}
              disabled={busy}
              className={subtleBtn}
            >
              Cancel
            </button>
          </div>
        </form>
      </Modal>

      <div className="pointer-events-none fixed right-6 bottom-6 z-50 flex w-full max-w-sm flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            aria-live="polite"
            className={`pointer-events-auto rounded-xl border px-4 py-3 text-sm font-medium shadow-lg shadow-black/40 ${toastTone[toast.tone]}`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </section>
  );
}

export default OpportunityTable;
