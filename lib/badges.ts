import type { AssessmentTrack, AssessmentAttempt } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { languageTargetKey } from "@/lib/assessments";

export function badgeSpecForAttempt(
  track: Pick<AssessmentTrack, "type" | "slug" | "title">,
  attempt: Pick<AssessmentAttempt, "language" | "dialect">,
): { targetType: "SKILL" | "LANGUAGE"; targetKey: string; label: string } {
  if (track.type === "LANGUAGE" && attempt.language) {
    const language = attempt.language.trim();
    const dialect = attempt.dialect?.trim() || null;
    return {
      targetType: "LANGUAGE",
      targetKey: languageTargetKey(language, dialect),
      label: dialect ? `${language} (${dialect})` : language,
    };
  }
  return {
    targetType: "SKILL",
    targetKey: track.slug,
    label: track.title,
  };
}

export async function issueBadgeForAttempt(args: {
  userId: string;
  track: Pick<AssessmentTrack, "type" | "slug" | "title">;
  attempt: Pick<AssessmentAttempt, "id" | "language" | "dialect">;
  score: number;
}) {
  const spec = badgeSpecForAttempt(args.track, args.attempt);
  const existing = await prisma.verificationBadge.findUnique({
    where: {
      userId_targetType_targetKey: {
        userId: args.userId,
        targetType: spec.targetType,
        targetKey: spec.targetKey,
      },
    },
  });

  const bestScore = Math.max(existing?.score ?? 0, args.score);
  const data = {
    label: spec.label,
    score: bestScore,
    topVetted: Boolean(existing?.topVetted) || bestScore >= 90,
    issuedAt: new Date(),
    attemptId: args.attempt.id,
  };

  return prisma.verificationBadge.upsert({
    where: {
      userId_targetType_targetKey: {
        userId: args.userId,
        targetType: spec.targetType,
        targetKey: spec.targetKey,
      },
    },
    create: {
      userId: args.userId,
      targetType: spec.targetType,
      targetKey: spec.targetKey,
      ...data,
    },
    update: data,
  });
}
