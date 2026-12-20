import type { MetadataRoute } from "next";
import { stat } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/agent";

export const dynamic = "force-dynamic";

const baseUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  SITE_URL
).replace(/\/+$/, "");
const OPPORTUNITY_EXPIRED_AFTER_DAYS = 60;

type ChangeFrequency = NonNullable<
  MetadataRoute.Sitemap[number]["changeFrequency"]
>;

const staticRoutes: Array<{
  path: string;
  source: string;
  changeFrequency: ChangeFrequency;
  priority: number;
}> = [
  { path: "/", source: "app/page.tsx", changeFrequency: "daily", priority: 1 },
  {
    path: "/opportunities",
    source: "app/opportunities/page.tsx",
    changeFrequency: "daily",
    priority: 0.9,
  },
  {
    path: "/experts",
    source: "app/experts/page.tsx",
    changeFrequency: "weekly",
    priority: 0.8,
  },
  {
    path: "/platforms",
    source: "app/platforms/page.tsx",
    changeFrequency: "weekly",
    priority: 0.7,
  },
  {
    path: "/for-companies",
    source: "app/for-companies/page.tsx",
    changeFrequency: "weekly",
    priority: 0.7,
  },
  {
    path: "/blog",
    source: "app/blog/page.tsx",
    changeFrequency: "daily",
    priority: 0.8,
  },
  {
    path: "/about",
    source: "app/about/page.tsx",
    changeFrequency: "monthly",
    priority: 0.6,
  },
  {
    path: "/contact",
    source: "app/contact/page.tsx",
    changeFrequency: "monthly",
    priority: 0.6,
  },
  {
    path: "/faq",
    source: "app/faq/page.tsx",
    changeFrequency: "monthly",
    priority: 0.5,
  },
  {
    path: "/pricing",
    source: "app/pricing/page.tsx",
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    path: "/privacy",
    source: "app/privacy/page.tsx",
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    path: "/terms",
    source: "app/terms/page.tsx",
    changeFrequency: "yearly",
    priority: 0.3,
  },
];

async function getStaticLastModified(source: string): Promise<Date> {
  try {
    const file = await stat(path.join(process.cwd(), source));
    return file.mtime;
  } catch {
    return new Date();
  }
}

function isExpiredOpportunity(job: {
  datePosted: Date | null;
  createdAt: Date;
}): boolean {
  const postedAt = job.datePosted ?? job.createdAt;
  const expiresAt = new Date(
    postedAt.getTime() + OPPORTUNITY_EXPIRED_AFTER_DAYS * 24 * 60 * 60 * 1000,
  );
  return Date.now() > expiresAt.getTime();
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [jobOffers, blogPosts, staticTimestamps] = await Promise.all([
    prisma.jobOffer.findMany({
      where: { slug: { not: null } },
      select: { slug: true, updatedAt: true, datePosted: true, createdAt: true },
    }),
    prisma.blogPost.findMany({
      where: { published: true },
      select: { slug: true, updatedAt: true },
    }),
    Promise.all(staticRoutes.map((route) => getStaticLastModified(route.source))),
  ]);

  const statics: MetadataRoute.Sitemap = staticRoutes.map((route, index) => ({
    url: `${baseUrl}${route.path}`,
    lastModified: staticTimestamps[index],
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const jobs: MetadataRoute.Sitemap = jobOffers
    .filter(
      (
        job,
      ): job is {
        slug: string;
        updatedAt: Date;
        datePosted: Date | null;
        createdAt: Date;
      } => Boolean(job.slug),
    )
    .filter((job) => !isExpiredOpportunity(job))
    .map((job) => ({
      url: `${baseUrl}/opportunities/${job.slug}`,
      lastModified: job.updatedAt,
      changeFrequency: "daily",
      priority: 0.9,
    }));

  const blogs: MetadataRoute.Sitemap = blogPosts.map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    lastModified: post.updatedAt,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...statics, ...jobs, ...blogs];
}
