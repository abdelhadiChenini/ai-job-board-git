import { CONTACT_EMAIL, SITE_URL } from "@/lib/agent";

const LLMS_TXT = `# Ameel AI

> Ameel AI is an AI talent marketplace that connects AI labs and platforms with vetted experts for model evaluation, data annotation, RLHF, prompt engineering, and multilingual data quality work. Experts can join and apply for free; companies can hire vetted AI talent through transparent plans.

## Core pages

- [Opportunities](${SITE_URL}/opportunities): Browse current remote AI roles from leading labs and platforms.
- [AI Platforms](${SITE_URL}/platforms): Explore the AI platforms hiring on Ameel AI (also available at ${SITE_URL}/ai-platforms).
- [Experts](${SITE_URL}/experts): Browse the directory of vetted AI experts.
- [For Companies](${SITE_URL}/for-companies): Learn how companies can hire vetted AI talent.
- [Blog](${SITE_URL}/blog): Insights, tutorials, and updates about the AI job market.
- [Pricing](${SITE_URL}/pricing): Current pricing for experts and companies.

## Contact

- [Email Ameel AI](mailto:${CONTACT_EMAIL}): ${CONTACT_EMAIL}
`;

export function GET() {
  return new Response(LLMS_TXT, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
