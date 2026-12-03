export const SITE_URL = "https://ameelai.com";
export const SITE_NAME = "Ameel AI";
export const CONTACT_EMAIL = "contact@ameelai.com";

export const FALLBACK_LOGO_URL =
  "https://res.cloudinary.com/db3tn33x3/image/upload/v1790600936/backfill/site-assets/clbhhzkx3dnrrjfkvo7x.png";

export const PLATFORM_INFO = {
  name: SITE_NAME,
  description:
    "Ameel AI is an AI talent marketplace connecting AI labs and platforms with vetted experts for model evaluation, data annotation, RLHF, prompt engineering, and multilingual data quality work.",
  url: SITE_URL,
  keyUrls: {
    opportunities: `${SITE_URL}/opportunities`,
    platforms: `${SITE_URL}/platforms`,
    experts: `${SITE_URL}/experts`,
    forCompanies: `${SITE_URL}/for-companies`,
    blog: `${SITE_URL}/blog`,
    pricing: `${SITE_URL}/pricing`,
    faq: `${SITE_URL}/faq`,
    contact: `${SITE_URL}/contact`,
  },
  pricingOverview:
    "Experts can join and apply for free. Companies can hire vetted AI talent with transparent pay-as-you-go rates or an enterprise subscription. See https://ameelai.com/pricing for the current plans.",
  contactEmail: CONTACT_EMAIL,
} as const;

export const MCP_SERVER_INFO = {
  name: "ameel-ai",
  version: "1.0.0",
} as const;

export const MCP_ENDPOINT = `${SITE_URL}/api/mcp`;

export type OpportunitySearchInput = {
  query?: string;
  category?: string;
  region?: string;
  platform?: string;
};

export const MCP_TOOLS = [
  {
    name: "search_opportunities",
    description:
      "Search read-only AI job opportunities on Ameel AI by free-text query, category, region, or hiring platform.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Free-text search across opportunity titles, descriptions, and AI lab names.",
        },
        category: {
          type: "string",
          description: "Opportunity category, such as Data Annotation.",
        },
        region: {
          type: "string",
          description: "Opportunity region, such as Remote or Europe.",
        },
        platform: {
          type: "string",
          description: "Hiring platform name, such as Turing or Micro1.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_platform_info",
    description:
      "Return a read-only overview of Ameel AI, including its purpose, key URLs, pricing overview, and contact email.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
] as const;

export function buildOpportunitiesUrl(
  input: OpportunitySearchInput = {},
): string {
  const params = new URLSearchParams();
  if (input.query?.trim()) params.set("q", input.query.trim());
  if (input.category?.trim()) params.set("category", input.category.trim());
  if (input.region?.trim()) params.set("region", input.region.trim());
  if (input.platform?.trim()) params.set("platform", input.platform.trim());
  const query = params.toString();
  return `${SITE_URL}/opportunities${query ? `?${query}` : ""}`;
}

export function summarizeOpportunitySearch(input: OpportunitySearchInput = {}) {
  const filters = {
    query: input.query?.trim() || null,
    category: input.category?.trim() || null,
    region: input.region?.trim() || null,
    platform: input.platform?.trim() || null,
  };
  const hasFilters = Object.values(filters).some(Boolean);
  return {
    url: buildOpportunitiesUrl(input),
    filters,
    summary: hasFilters
      ? "Open this URL on Ameel AI to view live opportunities matching the requested filters."
      : "Open this URL on Ameel AI to view the latest AI opportunities.",
  };
}
