import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseExpertLanguages, replaceExpertLanguages } from "@/lib/languages";

const AVAILABLE_VALUES = ["Available for Work", "Not Looking"];

function parseSkills(value: unknown):
  | Prisma.InputJsonValue
  | null
  | undefined {
  if (value === undefined) return undefined;

  const skills = Array.isArray(value)
    ? value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    : typeof value === "string"
      ? value
          .split(/[,]+/)
          .map((item) => item.trim())
          .filter(Boolean)
      : null;

  if (skills === null) return null;
  return skills as unknown as Prisma.InputJsonValue;
}

function strOrNull(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function hourlyRateValue(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : null;
  }
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return value.trim() ? (Number.isFinite(parsed) ? String(parsed) : value.trim()) : null;
  }
  return null;
}

export async function GET() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const [profile, languages] = await Promise.all([
    prisma.expertProfile.findUnique({
      where: { userId: session.user.id },
      select: {
        hourlyRate: true,
        skills: true,
        bio: true,
        availability: true,
      },
    }),
    prisma.expertLanguage.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "asc" },
      select: { language: true, dialect: true, proficiency: true },
    }),
  ]);

  const skills = Array.isArray(profile?.skills)
    ? profile.skills.filter((item): item is string => typeof item === "string")
    : [];

  return NextResponse.json({
    profile: {
      hourlyRate: profile?.hourlyRate ?? "",
      skills,
      bio: profile?.bio ?? "",
      availability: profile?.availability ?? "Not Looking",
      expertLanguages: languages,
    },
  });
}

export async function PUT(request: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const b = (body ?? {}) as Record<string, unknown>;

  const data: Prisma.ExpertProfileUncheckedUpdateInput = {};

  if ("hourlyRate" in b) {
    const value = hourlyRateValue(b.hourlyRate);
    if (value === undefined) {
      return NextResponse.json(
        { error: "hourlyRate must be a valid number." },
        { status: 400 },
      );
    }
    data.hourlyRate = value;
  }

  if ("skills" in b) {
    const skills = parseSkills(b.skills);
    if (skills === null) {
      return NextResponse.json(
        { error: "skills must be an array of strings or a comma-separated string." },
        { status: 400 },
      );
    }
    data.skills = skills;
  }

  if ("bio" in b) {
    data.bio = strOrNull(b.bio);
  }

  if ("availability" in b) {
    if (!AVAILABLE_VALUES.includes(String(b.availability))) {
      return NextResponse.json(
        { error: "availability must be 'Available for Work' or 'Not Looking'." },
        { status: 400 },
      );
    }
    data.availability = String(b.availability);
  }

  let expertLanguages: { language: string; dialect: string | null; proficiency: string }[] | undefined;
  if ("expertLanguages" in b) {
    const parsed = parseExpertLanguages(b.expertLanguages);
    if (parsed === null) {
      return NextResponse.json(
        { error: "expertLanguages must be a list of valid language, dialect and proficiency entries." },
        { status: 400 },
      );
    }
    expertLanguages = parsed;
  }

  const profile = await prisma.expertProfile.upsert({
    where: { userId: session.user.id },
    create: {
      ...(data as Prisma.ExpertProfileUncheckedCreateInput),
      userId: session.user.id,
      fullName: session.user.email ?? "Expert",
    },
    update: data,
  });

  if (expertLanguages) {
    await replaceExpertLanguages(session.user.id, expertLanguages);
  }

  return NextResponse.json({ profile, expertLanguages });
}