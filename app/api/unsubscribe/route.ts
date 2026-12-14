import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyUnsubscribeToken } from "@/lib/weeklyDigestToken";

export const dynamic = "force-dynamic";

const SITE_URL = "https://ameelai.com";

function renderPage({
  title,
  message,
  status,
}: {
  title: string;
  message: string;
  status: number;
}): NextResponse {
  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title} · Ameel AI</title>
  </head>
  <body style="margin:0;padding:0;background-color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="min-height:100vh;background-color:#0f172a;padding:48px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #1e293b;">
            <tr>
              <td style="background-color:#0f172a;padding:28px 32px;">
                <p style="margin:0;font-size:20px;font-weight:700;color:#ffffff;">Ameel AI</p>
                <p style="margin:6px 0 0;font-size:13px;color:#94a3b8;">Curated AI &amp; remote opportunities</p>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#0f172a;">${title}</h1>
                <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#475569;">${message}</p>
                <a href="${SITE_URL}/opportunities" style="display:inline-block;background-color:#2563eb;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;padding:12px 22px;border-radius:8px;">Browse opportunities</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return new NextResponse(html, {
    status,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

async function handleUnsubscribe(token: string | null): Promise<NextResponse> {
  if (!token) {
    return renderPage({
      title: "Unsubscribe link is invalid",
      message:
        "This unsubscribe link is missing its token. Please use the link from the most recent digest email.",
      status: 400,
    });
  }

  const userId = verifyUnsubscribeToken(token);

  if (!userId) {
    return renderPage({
      title: "Unsubscribe link is invalid",
      message:
        "This unsubscribe link could not be verified. Please use the link from the most recent digest email.",
      status: 400,
    });
  }

  const result = await prisma.user.updateMany({
    where: { id: userId },
    data: { weeklyDigestEnabled: false },
  });

  if (result.count === 0) {
    return renderPage({
      title: "Unsubscribe link is invalid",
      message:
        "We could not find the account for this link. It may have been deleted already.",
      status: 404,
    });
  }

  return renderPage({
    title: "You're unsubscribed",
    message:
      "You will no longer receive the weekly opportunity digest. You can turn it back on any time from your dashboard settings.",
    status: 200,
  });
}

export async function GET(request: NextRequest) {
  return handleUnsubscribe(request.nextUrl.searchParams.get("token"));
}

/**
 * Some mailbox providers send RFC 8058 one-click unsubscribes as a POST with a
 * form body rather than a GET, so accept both shapes.
 */
export async function POST(request: NextRequest) {
  const queryToken = request.nextUrl.searchParams.get("token");
  if (queryToken) {
    return handleUnsubscribe(queryToken);
  }

  const body = await request.text().catch(() => "");
  const formToken = new URLSearchParams(body).get("token");
  return handleUnsubscribe(formToken);
}
