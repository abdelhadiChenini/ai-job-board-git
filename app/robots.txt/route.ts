const ROBOTS_TXT = `User-agent: *
Allow: /

User-agent: Mediapartners-Google
Allow: /

User-agent: Googlebot
Allow: /

Disallow: /dashboard/
Disallow: /api/
Disallow: /experts/*
Content-Signal: search=yes, ai-input=yes, ai-train=no

Sitemap: https://ameelai.com/sitemap.xml
`;

export function GET() {
  return new Response(ROBOTS_TXT, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
