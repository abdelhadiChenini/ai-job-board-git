import { NextRequest, NextResponse } from "next/server";
import { getAdminSession, readJsonBody } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { generateSocialPost } from "@/lib/socialPostGenerator";

export const dynamic = "force-dynamic";

const COOLDOWN_HOURS = 2;
const RECOMMENDED_DAILY_SHARES = 3;

function formatSalary(
  currency: string,
  salaryMin: number | null,
  salaryMax: number | null,
): string {
  if (salaryMin == null && salaryMax == null) return "";
  const min = salaryMin == null ? "" : `${salaryMin}`;
  const max = salaryMax == null ? "" : `${salaryMax}`;
  return `${currency} ${min}${min && max ? " - " : ""}${max}`.trim();
}

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://ameelai.com").replace(/\/+$/, "");
}

function startOfTodayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

async function getShareStatus(opportunityId: string) {
  const now = new Date();
  const todayStart = startOfTodayUtc();
  const [lastShare, todayCount, jobShareCount] = await Promise.all([
    prisma.socialShareLog.findFirst({
      where: { opportunityId },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true, templateId: true },
    }),
    prisma.socialShareLog.count({ where: { createdAt: { gte: todayStart } } }),
    prisma.socialShareLog.count({ where: { opportunityId } }),
  ]);

  const cooldownMs = COOLDOWN_HOURS * 60 * 60 * 1000;
  const lastSharedAt = lastShare?.createdAt ?? null;
  const msSinceLastShare = lastSharedAt ? now.getTime() - lastSharedAt.getTime() : null;
  const withinCooldown = msSinceLastShare != null && msSinceLastShare < cooldownMs;
  const cooldownRemainingMinutes = withinCooldown && msSinceLastShare != null
    ? Math.ceil((cooldownMs - msSinceLastShare) / 60000)
    : 0;

  return {
    lastSharedAt: lastSharedAt ? lastSharedAt.toISOString() : null,
    lastTemplateId: lastShare?.templateId ?? null,
    sharedBefore: jobShareCount > 0,
    withinCooldown,
    cooldownRemainingMinutes,
    todayCount,
    recommendedDailyShares: RECOMMENDED_DAILY_SHARES,
  };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await params;
  const opportunity = await prisma.jobOffer.findUnique({
    where: { id },
    include: { platform: { select: { name: true } } },
  });

  if (!opportunity) {
    return NextResponse.json({ error: "Opportunity not found." }, { status: 404 });
  }

  const status = await getShareStatus(id);
  const url = `${siteUrl()}/opportunities/${opportunity.slug}`;
  const draft = generateSocialPost(
    {
      id: opportunity.id,
      title: opportunity.title,
      company: opportunity.platform.name || opportunity.aiLabName || "Ameel AI",
      aiLabName: opportunity.aiLabName,
      salaryMin: opportunity.salaryMin,
      salaryMax: opportunity.salaryMax,
      currency: opportunity.currency,
      region: opportunity.region,
      category: opportunity.category,
      tags: Array.isArray(opportunity.tags) ? (opportunity.tags as string[]) : [],
      description: opportunity.description,
      url,
    },
    { avoidTemplateId: status.lastTemplateId },
  );

  return NextResponse.json({
    ok: true,
    draft,
    status,
    opportunity: {
      id: opportunity.id,
      title: opportunity.title,
      platform: opportunity.platform.name,
      url,
    },
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await params;
  const body = (await readJsonBody(request)) ?? {};
  const action = typeof body.action === "string" ? body.action : "send";

  const opportunity = await prisma.jobOffer.findUnique({
    where: { id },
    include: { platform: { select: { name: true } } },
  });

  if (!opportunity) {
    return NextResponse.json({ error: "Opportunity not found." }, { status: 404 });
  }

  const status = await getShareStatus(id);
  const url = `${siteUrl()}/opportunities/${opportunity.slug}`;
  const input = {
    id: opportunity.id,
    title: opportunity.title,
    company: opportunity.platform.name || opportunity.aiLabName || "Ameel AI",
    aiLabName: opportunity.aiLabName,
    salaryMin: opportunity.salaryMin,
    salaryMax: opportunity.salaryMax,
    currency: opportunity.currency,
    region: opportunity.region,
    category: opportunity.category,
    tags: Array.isArray(opportunity.tags) ? (opportunity.tags as string[]) : [],
    description: opportunity.description,
    url,
  };

  if (action === "preview") {
    const avoidTemplateId = typeof body.avoidTemplateId === "string" ? body.avoidTemplateId : status.lastTemplateId;
    const requestedTemplateId = typeof body.templateId === "string" ? body.templateId : undefined;
    const draft = generateSocialPost(input, { avoidTemplateId, templateId: requestedTemplateId });
    return NextResponse.json({ ok: true, draft, status, opportunity: { id: opportunity.id, title: opportunity.title, platform: opportunity.platform.name, url } });
  }

  if (action !== "send") {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }

  const force = body.force === true;
  if (status.sharedBefore && !force) {
    return NextResponse.json(
      { error: "This job was already shared. Confirm to share it again.", code: "ALREADY_SHARED", status },
      { status: 409 },
    );
  }

  const shareToLinkedin = body.shareToLinkedin !== false;
  const shareToX = body.shareToX !== false;
  if (!shareToLinkedin && !shareToX) {
    return NextResponse.json({ error: "Select at least one platform to share to." }, { status: 400 });
  }

  const webhookUrl = process.env.MAKE_WEBHOOK_URL;
  if (!webhookUrl) {
    return NextResponse.json({ error: "MAKE_WEBHOOK_URL is not configured." }, { status: 500 });
  }

  const templateId = typeof body.templateId === "string" ? body.templateId : null;
  const linkedinText = typeof body.linkedinText === "string" && body.linkedinText.trim()
    ? body.linkedinText.trim()
    : generateSocialPost(input, { avoidTemplateId: status.lastTemplateId, templateId: templateId ?? undefined }).linkedinText;
  const xText = typeof body.xText === "string" && body.xText.trim()
    ? body.xText.trim()
    : generateSocialPost(input, { avoidTemplateId: status.lastTemplateId, templateId: templateId ?? undefined }).xText;

  const payload = {
    text: linkedinText,
    linkedinText,
    xText,
    shareToLinkedin,
    shareToX,
    title: opportunity.title,
    platform: opportunity.platform.name,
    aiLabName: opportunity.aiLabName,
    salary: formatSalary(opportunity.currency, opportunity.salaryMin, opportunity.salaryMax),
    currency: opportunity.currency,
    salaryMin: opportunity.salaryMin,
    salaryMax: opportunity.salaryMax,
    region: opportunity.region,
    category: opportunity.category,
    tags: Array.isArray(opportunity.tags) ? opportunity.tags : [],
    url,
    slug: opportunity.slug,
    id: opportunity.id,
  };

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    return NextResponse.json(
      { error: "Failed to trigger social sharing webhook." },
      { status: 502 },
    );
  }

  await prisma.socialShareLog.create({
    data: {
      opportunityId: opportunity.id,
      channel: shareToLinkedin && shareToX ? "both" : shareToLinkedin ? "linkedin" : "x",
      templateId,
    },
  });

  const nextStatus = await getShareStatus(id);
  return NextResponse.json({ ok: true, status: nextStatus }, { status: 200 });
}
