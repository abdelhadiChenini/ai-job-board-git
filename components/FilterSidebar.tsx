"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PREDEFINED_SKILLS } from "@/lib/constants";
import { LANGUAGES_AND_DIALECTS, LANGUAGE_OTHER_VALUE } from "@/lib/assessments";

const AVAILABILITY_OPTIONS = ["Available", "Not Looking"];

const SPECIALTY_OPTIONS = PREDEFINED_SKILLS;

const activePill =
  "rounded-full bg-gradient-to-r from-cyan-500 to-emerald-500 px-3 py-1 text-sm font-semibold text-white transition-colors";
const idlePill =
  "rounded-full bg-slate-800 px-3 py-1 text-sm font-medium text-slate-400 transition-colors hover:bg-slate-700 hover:text-slate-200";

export function FilterSidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const updateUrl = useCallback(
    (params: URLSearchParams) => {
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router],
  );

  const toggleAvailability = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (params.get("availability") === value) {
      params.delete("availability");
    } else {
      params.set("availability", value);
    }
    // Any filter change invalidates the current page: the result set shrinks or
    // reshuffles, so returning to page 1 avoids stranding the user on an empty
    // or out-of-range page.
    params.delete("page");
    updateUrl(params);
  };

  const toggleSpecialty = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    const current = params.getAll("specialty");
    if (current.some((item) => item === value)) {
      params.delete("specialty");
      current.forEach((item) => {
        if (item !== value) params.append("specialty", item);
      });
    } else {
      params.append("specialty", value);
    }
    params.delete("page");
    updateUrl(params);
  };

  const toggleVerified = () => {
    const params = new URLSearchParams(searchParams.toString());
    if (params.get("verified") === "1") {
      params.delete("verified");
    } else {
      params.set("verified", "1");
    }
    params.delete("page");
    updateUrl(params);
  };

  const setLanguageFilter = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== LANGUAGE_OTHER_VALUE) {
      params.set("language", value);
      params.delete("languageCustom");
    } else if (value === LANGUAGE_OTHER_VALUE) {
      params.delete("language");
      params.set("languageCustom", "1");
    } else {
      params.delete("language");
      params.delete("languageCustom");
    }
    params.delete("dialect");
    params.delete("page");
    updateUrl(params);
  };

  const setCustomLanguageFilter = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    const trimmed = value.trim();
    if (trimmed) params.set("language", trimmed);
    else params.delete("language");
    params.set("languageCustom", "1");
    params.delete("dialect");
    params.delete("page");
    updateUrl(params);
  };

  const setDialectFilter = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set("dialect", value);
    else params.delete("dialect");
    params.delete("page");
    updateUrl(params);
  };

  const clearFilters = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("availability");
    params.delete("specialty");
    params.delete("verified");
    params.delete("language");
    params.delete("dialect");
    params.delete("page");
    updateUrl(params);
  };

  const availability = searchParams.get("availability");
  const specialties = searchParams.getAll("specialty");
  const verifiedOnly = searchParams.get("verified") === "1";
  const selectedLanguage = searchParams.get("language") ?? "";
  const selectedDialect = searchParams.get("dialect") ?? "";
  const customLanguageMode = searchParams.get("languageCustom") === "1";
  const selectedLanguageIsKnown = LANGUAGES_AND_DIALECTS.some(
    (entry) => entry.language.toLowerCase() === selectedLanguage.toLowerCase(),
  );
  const dialectOptions =
    LANGUAGES_AND_DIALECTS.find(
      (entry) => entry.language.toLowerCase() === selectedLanguage.toLowerCase(),
    )?.dialects ?? [];
  const languageSelectValue =
    customLanguageMode || (selectedLanguage && !selectedLanguageIsKnown)
      ? LANGUAGE_OTHER_VALUE
      : selectedLanguage;
  const hasFilters =
    Boolean(availability) ||
    specialties.length > 0 ||
    verifiedOnly ||
    Boolean(selectedLanguage) ||
    Boolean(selectedDialect) ||
    customLanguageMode;

  return (
    <div className="sticky top-24 flex max-h-[calc(100vh-8rem)] flex-col gap-7 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 pb-6 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-white">Filters</h2>
        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-semibold text-accent transition-colors hover:text-blue-200"
          >
            Clear all
          </button>
        )}
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Verification
        </p>
        <button
          type="button"
          onClick={toggleVerified}
          aria-pressed={verifiedOnly}
          className={verifiedOnly ? activePill : idlePill}
        >
          {verifiedOnly ? "✓ Verified only" : "Verified only"}
        </button>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Language / Dialect
        </p>
        <div className="mt-3 flex flex-col gap-2">
          <select
            aria-label="Filter by language"
            value={languageSelectValue}
            onChange={(event) => setLanguageFilter(event.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 focus:border-accent focus:outline-none"
          >
            <option value="">Any language</option>
            {LANGUAGES_AND_DIALECTS.map((entry) => (
              <option key={entry.language} value={entry.language}>
                {entry.language}
              </option>
            ))}
            <option value={LANGUAGE_OTHER_VALUE}>Other (specify)</option>
          </select>
          {languageSelectValue === LANGUAGE_OTHER_VALUE && (
            <input
              aria-label="Custom language"
              type="text"
              value={selectedLanguage}
              onChange={(event) => setCustomLanguageFilter(event.target.value)}
              placeholder="Type a language"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-accent focus:outline-none"
            />
          )}
          {(dialectOptions.length > 0 || selectedLanguage) && (
            <div className="flex flex-col gap-2">
              {dialectOptions.length > 0 && (
                <select
                  aria-label="Filter by dialect"
                  value={selectedDialect && !dialectOptions.includes(selectedDialect) ? "__custom__" : selectedDialect}
                  onChange={(event) => setDialectFilter(event.target.value === "__custom__" ? selectedDialect : event.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 focus:border-accent focus:outline-none"
                >
                  <option value="">Any dialect</option>
                  {dialectOptions.map((dialect) => (
                    <option key={dialect} value={dialect}>
                      {dialect}
                    </option>
                  ))}
                  <option value="__custom__">Other (specify)</option>
                </select>
              )}
              <input
                aria-label="Custom dialect"
                type="text"
                value={selectedDialect}
                onChange={(event) => setDialectFilter(event.target.value)}
                placeholder="Dialect / variant (optional)"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-accent focus:outline-none"
              />
            </div>
          )}
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Availability
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {AVAILABILITY_OPTIONS.map((option) => {
            const isActive = availability === option;
            return (
              <li key={option}>
                <button
                  type="button"
                  onClick={() => toggleAvailability(option)}
                  className={isActive ? activePill : idlePill}
                  aria-pressed={isActive}
                >
                  {option}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Specialty
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {SPECIALTY_OPTIONS.map((option) => {
            const isActive = specialties.includes(option);
            return (
              <li key={option}>
                <button
                  type="button"
                  onClick={() => toggleSpecialty(option)}
                  className={isActive ? activePill : idlePill}
                  aria-pressed={isActive}
                >
                  {option}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export default FilterSidebar;
