import type { Metadata } from "next";
import { Suspense } from "react";
import Hero from "@/app/components/Hero";
import TrendingOpportunities from "@/app/components/TrendingOpportunities";
import OpportunityCarousel from "@/components/OpportunityCarousel";
import { TrustedExperience, VerifiedTalent } from "@/app/components/TrustSignals";
import { WhyAmeelai } from "@/app/components/WhyAmeelai";
import { prisma } from "@/lib/prisma";
import { safeRead } from "@/lib/safeQuery";
import { fetchTrendingOpportunities } from "@/lib/trendingOpportunities";
import { buildHomepageJsonLd } from "@/lib/structuredData";
import SafeImage from "@/components/SafeImage";

const HOMEPAGE_DESCRIPTION =
  "Find remote AI training, data annotation, model evaluation, RLHF, and prompt engineering opportunities with leading AI labs and platforms. Ameel AI connects vetted experts with companies building the future of AI.";

export const metadata: Metadata = {
  title: { absolute: "Ameel AI | AI Talent Marketplace & Remote AI Jobs" },
  description: HOMEPAGE_DESCRIPTION,
  alternates: { canonical: "/" },
};

function platformInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

function TrendingOpportunitiesSkeleton() {
  return (
    <div
      className="mt-16 flex w-full flex-col"
      role="status"
      aria-label="Loading trending opportunities"
    >
      <div className="mb-6 flex items-end justify-between">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-white/10" />
        <div className="flex items-center gap-2">
          <div className="h-9 w-9 animate-pulse rounded-full bg-slate-800" />
          <div className="h-9 w-9 animate-pulse rounded-full bg-slate-800" />
        </div>
      </div>
      <div className="mb-6 h-4 w-80 animate-pulse rounded bg-white/10" />
      <div className="flex gap-6 overflow-hidden pb-4">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="h-56 w-80 shrink-0 animate-pulse rounded-2xl border border-white/10 bg-slate-900/50"
          />
        ))}
      </div>
    </div>
  );
}

export default async function HomePage() {
  const [trendingOpportunities, latestOpportunities, platforms, seo] =
    await Promise.all([
      safeRead(
        "homepage trending opportunities",
        () => fetchTrendingOpportunities({}),
        [],
      ),
      safeRead(
        "homepage latest opportunities",
        () =>
          prisma.jobOffer.findMany({
            include: {
              platform: { select: { name: true, slug: true, logoUrl: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 12,
          }),
        [],
      ),
      safeRead(
        "homepage platforms",
        () =>
          prisma.aIPlatform.findMany({
            select: {
              id: true,
              name: true,
              websiteUrl: true,
              description: true,
              logoUrl: true,
            },
            orderBy: { name: "asc" },
            take: 8,
          }),
        [],
      ),
      safeRead(
        "homepage seo settings",
        () => prisma.seoSetting.findUnique({ where: { id: "global" } }),
        null,
      ),
    ]);

  const sameAs = [
    seo?.linkedinUrl,
    seo?.twitterUrl,
    seo?.instagramUrl,
    seo?.youtubeUrl,
  ].filter((url): url is string => Boolean(url));

  const homepageJsonLd = buildHomepageJsonLd({
    description: seo?.metaDescription || HOMEPAGE_DESCRIPTION,
    logoUrl: seo?.logoUrl,
    sameAs,
    opportunities: latestOpportunities.map((opportunity) => ({
      title: opportunity.title,
      slug: opportunity.slug,
      aiLabName: opportunity.aiLabName,
    })),
  });

  return (
    <div className="mx-auto w-full max-w-7xl">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(homepageJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <Hero />

      <TrustedExperience />

      <div
        role="note"
        className="mt-8 flex items-start gap-3 rounded-xl border border-yellow-500/20 bg-yellow-500/10 p-5 text-yellow-200"
      >
        <svg
          className="mt-0.5 h-5 w-5 shrink-0 text-yellow-400"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 6a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 6Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
            clipRule="evenodd"
          />
        </svg>
        <p className="text-sm leading-relaxed">
          Transparency notice: some listings on this site are affiliate links,
          and we may earn a commission when you apply through them. This never
          affects your chances of getting hired or a platform&apos;s rating.
        </p>
      </div>

      <Suspense fallback={<TrendingOpportunitiesSkeleton />}>
        <TrendingOpportunities
          title="Trending Opportunities"
          initialOpportunities={trendingOpportunities}
        />
      </Suspense>

      <WhyAmeelai />

      <OpportunityCarousel
        title="Latest Opportunities"
        opportunities={latestOpportunities}
      />

      <section className="pb-16">
        <header>
          <h2 className="bg-gradient-to-r from-white to-emerald-400 bg-clip-text text-3xl font-bold tracking-tight text-transparent">
            Explore AI Work Platforms
          </h2>
          <p className="mt-3 text-slate-400">
            Partners hiring for AI training, data quality and evaluation
            projects.
          </p>
        </header>

        {platforms.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
            <h3 className="text-lg font-semibold text-slate-100">
              No platforms listed yet
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              New AI platforms will appear here soon.
            </p>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4">
            {platforms.map((platform) => (
              <a
                key={platform.id}
                href={platform.websiteUrl ?? "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-5 text-slate-200 transition-all duration-300 hover:-translate-y-1 hover:border-slate-700 hover:bg-slate-800/50 hover:shadow-[0_8px_30px_rgb(0,0,0,0.12)]"
              >
                <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-2">
                  {platform.logoUrl ? (
                     
                    <SafeImage
                      src={platform.logoUrl}
                      alt={`${platform.name} logo`}
                      width={44}
                      height={44}
                      className="h-full w-full object-cover rounded-xl"
                    />
                  ) : (
                    <span className="text-sm font-bold text-slate-300">
                      {platformInitials(platform.name)}
                    </span>
                  )}
                </span>
                <h3 className="text-sm font-semibold leading-snug text-slate-100">
                  {platform.name}
                </h3>
                <p className="line-clamp-2 text-xs leading-relaxed text-slate-400">
                  {platform.description ?? "Partner AI platform."}
                </p>
              </a>
            ))}
          </div>
        )}
      </section>

      <VerifiedTalent />
    </div>
  );
}