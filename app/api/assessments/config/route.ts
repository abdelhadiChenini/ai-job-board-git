import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isR2Configured } from "@/lib/r2";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  return NextResponse.json({
    audioEnabled: isR2Configured(),
    gradingEnabled: Boolean(process.env.OPENAI_API_KEY?.trim()),
  });
}
