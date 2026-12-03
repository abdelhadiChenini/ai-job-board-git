import {
  CONTACT_EMAIL,
  FALLBACK_LOGO_URL,
  SITE_NAME,
  SITE_URL,
} from "@/lib/agent";

type HomepageOpportunity = {
  title: string;
  slug: string | null;
  aiLabName: string;
};

type HomepageJsonLdInput = {
  description: string;
  logoUrl?: string | null;
  sameAs?: string[];
  opportunities?: HomepageOpportunity[];
};

export function buildHomepageJsonLd({
  description,
  logoUrl,
  sameAs = [],
  opportunities = [],
}: HomepageJsonLdInput) {
  const logo = logoUrl || FALLBACK_LOGO_URL;
  const organizationId = `${SITE_URL}/#organization`;
  const websiteId = `${SITE_URL}/#website`;
  const webpageId = `${SITE_URL}/#webpage`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: "Ameel AI",
        alternateName: SITE_NAME,
        url: SITE_URL,
        logo: {
          "@type": "ImageObject",
          url: logo,
        },
        description,
        email: CONTACT_EMAIL,
        contactPoint: {
          "@type": "ContactPoint",
          email: CONTACT_EMAIL,
          contactType: "customer support",
          availableLanguage: ["English"],
        },
        ...(sameAs.length > 0 ? { sameAs } : {}),
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: SITE_URL,
        name: SITE_NAME,
        description,
        publisher: { "@id": organizationId },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_URL}/opportunities?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "WebPage",
        "@id": webpageId,
        url: SITE_URL,
        name: `${SITE_NAME} | AI Talent Marketplace`,
        description,
        isPartOf: { "@id": websiteId },
        about: { "@id": organizationId },
        primaryImageOfPage: {
          "@type": "ImageObject",
          url: logo,
        },
      },
      {
        "@type": "ItemList",
        "@id": `${SITE_URL}/#opportunities`,
        name: "Latest AI opportunities",
        description:
          "Recently published AI training, evaluation, annotation, and language opportunities.",
        url: `${SITE_URL}/opportunities`,
        numberOfItems: opportunities.length,
        itemListElement: opportunities.map((opportunity, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: `${opportunity.title} at ${opportunity.aiLabName}`,
          url: opportunity.slug
            ? `${SITE_URL}/opportunities/${opportunity.slug}`
            : `${SITE_URL}/opportunities`,
        })),
      },
    ],
  };
}
