import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { attemptId } = await context.params;
  const attempt = await prisma.assessmentAttempt.findFirst({
    where: { id: attemptId, userId: session.user.id },
    select: { id: true, status: true },
  });

  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
  }

  if (attempt.status !== "FLAGGED" && attempt.status !== "FAILED") {
    return NextResponse.json(
      { error: "Only flagged or failed attempts can be appealed." },
      { status: 400 },
    );
  }

  await prisma.assessmentAttempt.update({
    where: { id: attempt.id },
    data: { status: "APPEALED" },
  });

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/assessments");
  revalidatePath("/admin/reviews");

  return NextResponse.json({ ok: true, status: "APPEALED" });
}
