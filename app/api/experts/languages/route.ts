import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseExpertLanguages, replaceExpertLanguages } from "@/lib/languages";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const languages = await prisma.expertLanguage.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "asc" },
    select: { id: true, language: true, dialect: true, proficiency: true },
  });

  return NextResponse.json({ languages });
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

  const languages = parseExpertLanguages((body as Record<string, unknown>)?.languages);
  if (!languages) {
    return NextResponse.json(
      { error: "languages must be a list of valid language, dialect and proficiency entries." },
      { status: 400 },
    );
  }

  await replaceExpertLanguages(session.user.id, languages);
  return NextResponse.json({ languages });
}
