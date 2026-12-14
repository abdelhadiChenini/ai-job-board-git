import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runWeeklyDigest } from "@/lib/weeklyDigest";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const UNAUTHORIZED = NextResponse.json(
  { error: "Unauthorized." },
  { status: 401 },
);

/**
 * Constant-time comparison so the cron secret cannot be guessed one byte at a
 * time through response timing.
 */
function secretsMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);

  if (a.length !== b.length) {
    return false;
  }

  return timingSafeEqual(a, b);
}

function isAuthorized(request: Request): boolean {
  const expected = process.env.CRON_SECRET?.trim();

  // An unset secret denies everyone instead of allowing everyone, so a deploy
  // that forgets the env var disables the cron rather than exposing it.
  if (!expected) {
    return false;
  }

  const bearer = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "")
    .trim();

  return Boolean(bearer && secretsMatch(bearer, expected));
}

async function handle(request: Request): Promise<Response> {
  if (!isAuthorized(request)) {
    return UNAUTHORIZED;
  }

  const dryRun = new URL(request.url).searchParams.get("dryRun") === "true";

  try {
    const summary = await runWeeklyDigest({ dryRun });
    return NextResponse.json(summary);
  } catch (error) {
    console.error("[weekly-digest] run failed:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "The weekly digest could not be sent.",
      },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
