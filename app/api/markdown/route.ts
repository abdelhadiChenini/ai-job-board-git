import { CONTACT_EMAIL, SITE_URL } from "@/lib/agent";

export const dynamic = "force-dynamic";

const HOMEPAGE_MARKDOWN = `# Ameel AI

> AI talent marketplace connecting AI labs and platforms with vetted experts for model evaluation, data annotation, RLHF, prompt engineering, and multilingual data quality work.

Ameel AI helps experts find remote AI work and helps companies hire vetted AI talent. Some listings are affiliate links, and Ameel AI may earn a commission when someone applies through them; this never affects hiring chances or platform ratings.

## Start here

- [Browse AI opportunities](${SITE_URL}/opportunities)
- [Explore AI platforms](${SITE_URL}/platforms)
- [Browse the expert directory](${SITE_URL}/experts)
- [Hire AI talent](${SITE_URL}/for-companies)
- [Read the blog](${SITE_URL}/blog)
- [View pricing](${SITE_URL}/pricing)

## Why Ameel AI

- Curated roles from leading AI labs and platforms.
- Opportunities for model evaluation, data annotation, RLHF, prompt engineering, and language specialists.
- Free for experts to join and apply.
- Transparent hiring plans for companies.

## Contact

Email [${CONTACT_EMAIL}](mailto:${CONTACT_EMAIL}).
`;

export function GET() {
  return new Response(HOMEPAGE_MARKDOWN, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: "Accept",
      "Cache-Control": "public, max-age=300",
    },
  });
}
