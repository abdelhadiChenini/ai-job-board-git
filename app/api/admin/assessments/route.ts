import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { issueBadgeForAttempt } from "@/lib/badges";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const attempts = await prisma.assessmentAttempt.findMany({
    where: { status: { in: ["FLAGGED", "APPEALED"] } },
    orderBy: { startedAt: "desc" },
    take: 100,
    include: {
      user: {
        select: {
          id: true,
          email: true,
          expertProfile: { select: { fullName: true } },
        },
      },
      track: {
        select: {
          id: true,
          slug: true,
          title: true,
          type: true,
          passingScore: true,
        },
      },
      badges: {
        select: { id: true, label: true, score: true, targetType: true },
      },
    },
  });

  return NextResponse.json({ attempts });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object") {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const attemptId = typeof body.attemptId === "string" ? body.attemptId : "";
  const decision = body.decision;
  if (!attemptId || (decision !== "APPROVE" && decision !== "REJECT")) {
    return NextResponse.json({ error: "Invalid attemptId or decision." }, { status: 400 });
  }

  const attempt = await prisma.assessmentAttempt.findUnique({
    where: { id: attemptId },
    include: { track: true },
  });
  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
  }
  if (attempt.status !== "FLAGGED" && attempt.status !== "APPEALED") {
    return NextResponse.json(
      { error: "Only flagged or appealed attempts can be reviewed." },
      { status: 400 },
    );
  }

  if (decision === "APPROVE") {
    const score = attempt.score ?? attempt.track.passingScore;
    const badge = await issueBadgeForAttempt({
      userId: attempt.userId,
      track: attempt.track,
      attempt,
      score,
    });
    await prisma.assessmentAttempt.update({
      where: { id: attempt.id },
      data: { status: "PASSED" },
    });
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/assessments");
    revalidatePath("/experts");
    revalidatePath("/admin/reviews");
    return NextResponse.json({ ok: true, status: "PASSED", badge });
  }

  await prisma.$transaction(async (tx) => {
    await tx.verificationBadge.deleteMany({ where: { attemptId: attempt.id } });
    await tx.assessmentAttempt.update({
      where: { id: attempt.id },
      data: { status: "FAILED" },
    });
  });

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/assessments");
  revalidatePath("/experts");
  revalidatePath("/admin/reviews");
  return NextResponse.json({ ok: true, status: "FAILED" });
}
