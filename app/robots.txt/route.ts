import { SITE_URL } from "@/lib/agent";

const baseUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  SITE_URL
).replace(/\/+$/, "");

const disallows = [
  "Disallow: /dashboard/",
  "Disallow: /api/",
  "Disallow: /experts/*",
].join("\n");

const ROBOTS_TXT = `User-agent: *
Allow: /
${disallows}
Content-Signal: search=yes, ai-input=yes, ai-train=no

User-agent: Mediapartners-Google
Allow: /
${disallows}
Content-Signal: search=yes, ai-input=yes, ai-train=no

User-agent: Googlebot
Allow: /
${disallows}
Content-Signal: search=yes, ai-input=yes, ai-train=no

Sitemap: ${baseUrl}/sitemap.xml
`;

export function GET() {
  return new Response(ROBOTS_TXT, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
