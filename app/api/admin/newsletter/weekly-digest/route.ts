import { NextResponse } from "next/server";
import { Resend } from "resend";
import { getAdminSession, readJsonBody } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { formatResendFrom } from "@/lib/marketing";
import {
  digestProfileSelect,
  getDigestFirstName,
  loadDigestOpportunities,
  matchWeeklyDigestOpportunities,
  runWeeklyDigest,
} from "@/lib/weeklyDigest";
import { buildWeeklyDigestEmail } from "@/lib/weeklyDigestTemplate";
import {
  createUnsubscribeToken,
  getSiteUrl,
} from "@/lib/weeklyDigestToken";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const UNAUTHORIZED = NextResponse.json(
  { error: "Unauthorized." },
  { status: 401 },
);

export async function POST(request: Request) {
  const session = await getAdminSession();

  if (!session?.user?.email) {
    return UNAUTHORIZED;
  }

  const body = await readJsonBody(request);
  const action = typeof body?.action === "string" ? body.action : "";

  if (action === "run") {
    try {
      const summary = await runWeeklyDigest({
        dryRun: body?.dryRun === true,
      });
      return NextResponse.json(summary);
    } catch (error) {
      console.error("[weekly-digest] admin run failed:", error);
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

  if (action === "test") {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from = formatResendFrom(process.env.RESEND_FROM_EMAIL);

    if (!apiKey || !from) {
      return NextResponse.json(
        {
          error:
            "Resend is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL to send a test digest.",
        },
        { status: 503 },
      );
    }

    if (!session.user.id) {
      return NextResponse.json(
        { error: "Could not resolve your admin account." },
        { status: 400 },
      );
    }

    const [profile, opportunities, appliedRows] = await Promise.all([
      prisma.expertProfile.findUnique({
        where: { userId: session.user.id },
        select: digestProfileSelect,
      }),
      loadDigestOpportunities(),
      prisma.appliedOpportunity.findMany({
        where: { userId: session.user.id },
        select: { opportunityId: true },
      }),
    ]);

    if (opportunities.length === 0) {
      return NextResponse.json(
        {
          error:
            "There are no active opportunities, so there is nothing to put in a test digest.",
        },
        { status: 409 },
      );
    }

    const { jobs, isFallback } = matchWeeklyDigestOpportunities({
      profile,
      opportunities,
      appliedOpportunityIds: new Set(
        appliedRows.map((row) => row.opportunityId),
      ),
    });

    if (jobs.length === 0) {
      return NextResponse.json(
        { error: "No opportunities were available for this digest." },
        { status: 409 },
      );
    }

    let unsubscribeUrl: string;
    try {
      unsubscribeUrl = `${getSiteUrl()}/api/unsubscribe?token=${encodeURIComponent(
        createUnsubscribeToken(session.user.id),
      )}`;
    } catch (error) {
      console.error("[weekly-digest] could not sign unsubscribe link:", error);
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Could not sign the unsubscribe link.",
        },
        { status: 503 },
      );
    }

    const { subject, html, text } = buildWeeklyDigestEmail({
      firstName: getDigestFirstName(
        profile?.fullName,
        session.user.email ?? "",
      ),
      jobs,
      isFallback,
      unsubscribeUrl,
    });

    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to: session.user.email,
      subject,
      html,
      text,
      tags: [{ name: "campaign", value: "weekly_digest_test" }],
      headers: {
        "List-Unsubscribe": `<${unsubscribeUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });

    if (error) {
      console.error("[weekly-digest] test send failed:", error);
      return NextResponse.json(
        { error: error.message || "Resend rejected the test digest." },
        { status: 502 },
      );
    }

    return NextResponse.json({
      sent: true,
      to: session.user.email,
      matched: jobs.length,
      isFallback,
      message: `Test digest sent to ${session.user.email}.`,
    });
  }

  return NextResponse.json(
    { error: "Unknown action. Use \"test\" or \"run\"." },
    { status: 400 },
  );
}
