import { prisma } from "@/lib/prisma";
import {
  LANGUAGES_AND_DIALECTS,
  PROFICIENCY_LEVELS,
  normalizeDialectName,
  normalizeLanguageName,
} from "@/lib/assessments";

export type ExpertLanguageInput = {
  language: string;
  dialect: string | null;
  proficiency: string;
};

export function parseExpertLanguages(raw: unknown): ExpertLanguageInput[] | null {
  if (!Array.isArray(raw)) return null;
  if (raw.length > 20) return null;

  const seen = new Set<string>();
  const result: ExpertLanguageInput[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") return null;
    const obj = item as Record<string, unknown>;
    const rawLanguage = typeof obj.language === "string" ? obj.language.trim().slice(0, 80) : "";
    const rawDialect =
      typeof obj.dialect === "string" && obj.dialect.trim()
        ? obj.dialect.trim().slice(0, 80)
        : null;
    const proficiency =
      typeof obj.proficiency === "string" ? obj.proficiency.trim().slice(0, 40) : "";

    if (!rawLanguage) continue;
    if (proficiency && !(PROFICIENCY_LEVELS as readonly string[]).includes(proficiency)) {
      return null;
    }
    const language = normalizeLanguageName(rawLanguage);
    if (!language) continue;
    const dialect = normalizeDialectName(language, rawDialect);
    const key = `${language.toLowerCase()}|${(dialect ?? "").toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ language, dialect, proficiency: proficiency || "Fluent" });
  }
  return result;
}

export function formatLanguagesSummary(languages: ExpertLanguageInput[]): string {
  return languages
    .map((entry) =>
      entry.dialect
        ? `${entry.language} (${entry.dialect}) - ${entry.proficiency}`
        : `${entry.language} - ${entry.proficiency}`,
    )
    .join(", ");
}

export function languageDialects(language: string): string[] {
  return (
    LANGUAGES_AND_DIALECTS.find(
      (item) => item.language.toLowerCase() === language.trim().toLowerCase(),
    )?.dialects ?? []
  );
}

export async function replaceExpertLanguages(
  userId: string,
  languages: ExpertLanguageInput[],
) {
  await prisma.$transaction(async (tx) => {
    await tx.expertLanguage.deleteMany({ where: { userId } });
    if (languages.length > 0) {
      await tx.expertLanguage.createMany({
        data: languages.map((item) => ({ ...item, userId })),
      });
    }
    const profile = await tx.expertProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (profile) {
      await tx.expertProfile.update({
        where: { userId },
        data: { languages: formatLanguagesSummary(languages) || null },
      });
    }
  });
}
