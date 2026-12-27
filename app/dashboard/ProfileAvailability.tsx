"use client";

import { FormEvent, KeyboardEvent, useState } from "react";
import { PREDEFINED_SKILLS } from "@/lib/constants";
import {
  isVerifiableLanguage,
  LANGUAGES_AND_DIALECTS,
  LANGUAGE_OTHER_VALUE,
  PROFICIENCY_LEVELS,
  VERIFICATION_AVAILABILITY_NOTE,
} from "@/lib/assessments";
import { languageDialects } from "@/lib/languages";

const inputClass =
  "w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-slate-200 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500";

const selectClass =
  "w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500";

const labelClass = "flex flex-col gap-1.5 text-sm font-medium text-slate-300";

export type ExpertLanguageEntry = {
  language: string;
  dialect: string | null;
  proficiency: string;
};

type ProfileState = {
  hourlyRate: string;
  skills: string[];
  bio: string;
  availability: string;
  expertLanguages: ExpertLanguageEntry[];
};

export function ProfileAvailability({
  initialProfile,
}: {
  initialProfile: ProfileState;
}) {
  const [form, setForm] = useState<ProfileState>(initialProfile);
  const [searchQuery, setSearchQuery] = useState("");
  const [newLanguage, setNewLanguage] = useState(LANGUAGES_AND_DIALECTS[0].language);
  const [customLanguage, setCustomLanguage] = useState("");
  const [newDialect, setNewDialect] = useState("");
  const [customDialect, setCustomDialect] = useState("");
  const [newProficiency, setNewProficiency] = useState<string>(PROFICIENCY_LEVELS[1]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const activeLanguage = newLanguage === LANGUAGE_OTHER_VALUE ? customLanguage.trim() : newLanguage;
  const dialectOptions = newLanguage === LANGUAGE_OTHER_VALUE ? [] : languageDialects(newLanguage);
  const activeDialect = newDialect === LANGUAGE_OTHER_VALUE ? customDialect.trim() : newDialect;

  const addLanguage = () => {
    if (!activeLanguage) return;
    const dialect = activeDialect || null;
    setForm((prev) => ({
      ...prev,
      expertLanguages: [
        ...prev.expertLanguages.filter(
          (item) =>
            item.language.toLowerCase() !== activeLanguage.toLowerCase() ||
            (item.dialect ?? "").toLowerCase() !== (dialect ?? "").toLowerCase(),
        ),
        { language: activeLanguage, dialect, proficiency: newProficiency },
      ],
    }));
    setNewDialect("");
    setCustomDialect("");
  };

  const removeLanguage = (entry: ExpertLanguageEntry) =>
    setForm((prev) => ({
      ...prev,
      expertLanguages: prev.expertLanguages.filter(
        (item) =>
          item.language !== entry.language ||
          item.dialect !== entry.dialect ||
          item.proficiency !== entry.proficiency,
      ),
    }));

  const filteredSkills = PREDEFINED_SKILLS.filter(
    (skill) =>
      !form.skills.includes(skill) &&
      skill.toLowerCase().includes(searchQuery.trim().toLowerCase()),
  ).slice(0, 15);

  const update = <K extends keyof ProfileState>(key: K, value: ProfileState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const toggleSkill = (skill: string) =>
    setForm((prev) => ({
      ...prev,
      skills: prev.skills.includes(skill)
        ? prev.skills.filter((item) => item !== skill)
        : [...prev.skills, skill],
    }));

  const addCustomSkills = (raw: string) => {
    const chunks = raw
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    if (chunks.length === 0) return;

    setForm((prev) => ({
      ...prev,
      skills: Array.from(new Set([...prev.skills, ...chunks])),
    }));
    setSearchQuery("");
  };

  const handleSkillKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addCustomSkills(searchQuery);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setSaved(false);
    setSaving(true);

    try {
      const response = await fetch("/api/experts/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hourlyRate: form.hourlyRate,
          skills: form.skills,
          bio: form.bio,
          availability: form.availability,
          expertLanguages: form.expertLanguages,
        }),
      });
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setFormError(
          (data as { error?: string } | null)?.error ??
            "Something went wrong. Please try again.",
        );
        return;
      }

      setSaved(true);
    } catch {
      setFormError("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-lg font-bold text-slate-100">
          Profile &amp; Availability
        </h2>
        {saved && (
          <p
            role="status"
            className="rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-medium text-emerald-400"
          >
            Saved
          </p>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-5">
          {formError && (
            <p
              role="alert"
              className="mb-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400"
            >
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_220px]">
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-[160px_minmax(0,1fr)_minmax(0,1fr)]">
                <label className={labelClass}>
                  Hourly Rate
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.hourlyRate}
                    onChange={(event) =>
                      update("hourlyRate", event.target.value)
                    }
                    placeholder="e.g. 25"
                    className={inputClass}
                  />
                </label>

                <div className="flex flex-col gap-3">
                  <span className="text-sm font-medium text-slate-300">
                    Skills
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    onKeyDown={handleSkillKeyDown}
                    placeholder="Search all skills by name..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                  <p className="text-xs text-slate-500">
                    Press Enter or type a comma to add a custom skill.
                  </p>

                  <div className="mt-1 rounded-xl border border-blue-900/30 bg-slate-900/50 p-4">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      <svg
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        aria-hidden="true"
                        className="h-3.5 w-3.5 text-blue-500"
                      >
                        <path d="M12 2l2.4 7.2H22l-6 4.6 2.3 7.2-6.3-4.3-6.3 4.3L8 13.8 2 9.2h7.6z" />
                      </svg>
                      Suggested skills
                    </p>
                    {filteredSkills.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {filteredSkills.map((skill) => (
                          <button
                            key={skill}
                            type="button"
                            onClick={() => toggleSkill(skill)}
                            className="cursor-pointer rounded-full border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
                          >
                            {skill}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-slate-500">
                        No matching skills found.
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="text-xs font-medium text-slate-400">
                      Selected skills *
                    </p>
                    {form.skills.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {form.skills.map((skill) => (
                          <button
                            key={skill}
                            type="button"
                            onClick={() => toggleSkill(skill)}
                            className="flex cursor-pointer items-center gap-1 rounded-full border border-blue-600/50 bg-blue-600/20 px-3 py-1.5 text-xs text-blue-400 transition-colors hover:border-red-500/50 hover:bg-red-500/20 hover:text-red-400"
                          >
                            {skill}
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              aria-hidden="true"
                              className="h-3 w-3"
                            >
                              <path d="M6 6l12 12M18 6L6 18" />
                            </svg>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-slate-500">
                        No skills selected yet.
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  <span className="text-sm font-medium text-slate-300">
                    Languages &amp; Dialects
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <select
                      aria-label="Language"
                      value={newLanguage}
                      onChange={(event) => {
                        setNewLanguage(event.target.value);
                        setNewDialect("");
                        setCustomDialect("");
                      }}
                      className={selectClass}
                    >
                      {LANGUAGES_AND_DIALECTS.map((entry) => (
                        <option key={entry.language} value={entry.language}>
                          {entry.language}
                        </option>
                      ))}
                      <option value={LANGUAGE_OTHER_VALUE}>Other (specify)</option>
                    </select>
                    {newLanguage === LANGUAGE_OTHER_VALUE && (
                      <input
                        aria-label="Custom language"
                        type="text"
                        value={customLanguage}
                        onChange={(event) => setCustomLanguage(event.target.value)}
                        placeholder="Enter your language"
                        className={selectClass}
                      />
                    )}
                    <select
                      aria-label="Dialect or variant"
                      value={newDialect}
                      onChange={(event) => {
                        setNewDialect(event.target.value);
                        setCustomDialect("");
                      }}
                      className={selectClass}
                    >
                      <option value="">General / no dialect</option>
                      {dialectOptions.map((dialect) => (
                        <option key={dialect} value={dialect}>
                          {dialect}
                        </option>
                      ))}
                      <option value={LANGUAGE_OTHER_VALUE}>Other (specify)</option>
                    </select>
                    {newDialect === LANGUAGE_OTHER_VALUE && (
                      <input
                        aria-label="Custom dialect or variant"
                        type="text"
                        value={customDialect}
                        onChange={(event) => setCustomDialect(event.target.value)}
                        placeholder="Enter your dialect or variant"
                        className={selectClass}
                      />
                    )}
                    <select
                      aria-label="Self-reported proficiency"
                      value={newProficiency}
                      onChange={(event) => setNewProficiency(event.target.value)}
                      className={selectClass}
                    >
                      {PROFICIENCY_LEVELS.map((level) => (
                        <option key={level} value={level}>
                          {level}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={addLanguage}
                      disabled={!activeLanguage}
                      className="rounded-xl border border-blue-600/40 bg-blue-600/15 px-3 py-2 text-sm font-semibold text-blue-300 transition-colors hover:bg-blue-600/25"
                    >
                      + Add language
                    </button>
                  </div>
                  <p className="text-xs text-slate-500">
                    Self-reported proficiency is displayed alongside verified language badges.
                  </p>
                  <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-3">
                    {form.expertLanguages.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {form.expertLanguages.map((entry) => (
                          <button
                            key={`${entry.language}-${entry.dialect ?? ""}`}
                            type="button"
                            onClick={() => removeLanguage(entry)}
                            title={
                              isVerifiableLanguage(entry.language)
                                ? "Click to remove"
                                : `${VERIFICATION_AVAILABILITY_NOTE} Click to remove.`
                            }
                            className="flex cursor-pointer items-center gap-1 rounded-full border border-emerald-600/40 bg-emerald-600/15 px-3 py-1.5 text-xs text-emerald-300 transition-colors hover:border-red-500/50 hover:bg-red-500/20 hover:text-red-400"
                          >
                            {entry.language}
                            {entry.dialect ? ` (${entry.dialect})` : ""}
                            <span className="text-slate-400">· {entry.proficiency}</span>
                            <span aria-hidden="true">×</span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">No languages added yet.</p>
                    )}
                    {form.expertLanguages.some((entry) => !isVerifiableLanguage(entry.language)) && (
                      <p className="mt-2 text-xs text-slate-500">{VERIFICATION_AVAILABILITY_NOTE}</p>
                    )}
                  </div>
                </div>
              </div>

              <label className={labelClass}>
                Bio
                <textarea
                  rows={4}
                  value={form.bio}
                  onChange={(event) => update("bio", event.target.value)}
                  placeholder="Tell AI labs about your experience and specialities."
                  className={`${inputClass} resize-y`}
                />
              </label>
            </div>

            <div className="flex flex-col gap-4 lg:border-l lg:border-white/10 lg:pl-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Availability
              </p>

              <button
                type="button"
                role="switch"
                aria-checked={form.availability === "Available for Work"}
                onClick={() =>
                  update(
                    "availability",
                    form.availability === "Available for Work"
                      ? "Not Looking"
                      : "Available for Work",
                  )
                }
                className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors ${
                  form.availability === "Available for Work"
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                    : "border-slate-600 bg-slate-900/40 text-slate-300"
                }`}
              >
                <span>
                  {form.availability === "Available for Work"
                    ? "Available for Work"
                    : "Not Looking"}
                </span>
                <span
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                    form.availability === "Available for Work"
                      ? "bg-emerald-500"
                      : "bg-slate-600"
                  }`}
                  aria-hidden="true"
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
                      form.availability === "Available for Work"
                        ? "left-[22px]"
                        : "left-0.5"
                    }`}
                  />
                </span>
              </button>

              <p className="text-xs text-slate-500">
                Let AI labs know whether you&rsquo;re open to new work.
              </p>
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center rounded-full bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
    </section>
  );
}

export default ProfileAvailability;