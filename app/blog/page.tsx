import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { safeRead } from "@/lib/safeQuery";
import SafeImage from "@/components/SafeImage";
import Pagination from "@/components/Pagination";

const BLOG_DESCRIPTION =
  "Practical guides on remote AI jobs, model evaluation, data annotation, RLHF, and how to get hired on trusted AI platforms.";

export async function generateMetadata({
  searchParams: sp,
}: {
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const page = parsePage((await sp).page);
  const url = page > 1 ? `/blog?page=${page}` : "/blog";
  const title =
    page > 1 ? `AI Work Blog & Guides - Page ${page}` : "AI Work Blog & Guides";

  return {
    title,
    description: BLOG_DESCRIPTION,
    alternates: { canonical: url },
    openGraph: {
      title: `${title} | Ameel AI`,
      description: BLOG_DESCRIPTION,
      url,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | Ameel AI`,
      description: BLOG_DESCRIPTION,
    },
  };
}

export const revalidate = 60;

const PAGE_SIZE = 9;

type SearchParams = { page?: string };

function parsePage(raw: string | undefined): number {
  const parsed = Number.parseInt(raw ?? "", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return parsed;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default async function BlogIndexPage({
  searchParams: sp,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const searchParams = await sp;
  const requestedPage = parsePage(searchParams.page);

  const [total, posts] = await Promise.all([
    safeRead("published blog posts count", () => prisma.blogPost.count({ where: { published: true } }), 0),
    safeRead(
      "published blog posts",
      () =>
        prisma.blogPost.findMany({
          where: { published: true },
          orderBy: { publishedAt: "desc" },
          select: {
            slug: true,
            title: true,
            excerpt: true,
            publishedAt: true,
            createdAt: true,
            updatedAt: true,
            featuredImage: true,
          },
          take: PAGE_SIZE,
          skip: (requestedPage - 1) * PAGE_SIZE,
        }),
      [],
    ),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const pagePosts =
    page === requestedPage
      ? posts
      : await safeRead(
          "published blog posts page",
          () =>
            prisma.blogPost.findMany({
              where: { published: true },
              orderBy: { publishedAt: "desc" },
              select: {
                slug: true,
                title: true,
                excerpt: true,
                publishedAt: true,
                createdAt: true,
                updatedAt: true,
                featuredImage: true,
              },
              take: PAGE_SIZE,
              skip: (page - 1) * PAGE_SIZE,
            }),
          [],
        );

  return (
    <div className="mx-auto w-full max-w-7xl">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-slate-400">
        <ol className="flex items-center gap-2">
          <li><Link href="/" className="hover:text-white">Home</Link></li>
          <li aria-hidden="true">/</li>
          <li className="text-slate-200">Blog</li>
        </ol>
      </nav>

      <h1 className="mb-2 text-3xl font-bold text-slate-100">Blog &amp; Resources</h1>
      <p className="mb-8 max-w-3xl text-slate-400">
        Insights, guides, and practical advice for finding real remote AI work, from evaluation and annotation to RLHF and platform applications.
      </p>

      {pagePosts.length === 0 ? (
        <div className="rounded-card border border-slate-800 bg-slate-900/40 p-10 text-center">
          <p className="text-lg font-semibold text-slate-100">No posts published yet</p>
          <p className="mt-1 text-sm text-slate-400">Check back soon for insights from the AI job market.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {pagePosts.map((post) => (
              <Link
                key={post.slug}
                href={`/blog/${post.slug}`}
                className="block bg-slate-900/40 border border-slate-800 rounded-2xl p-6 transition-colors hover:border-slate-700"
              >
                {post.featuredImage && (
                  <SafeImage
                    src={post.featuredImage}
                    alt={`Cover image for ${post.title}`}
                    width={640}
                    height={360}
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className="mb-4 h-44 w-full rounded-xl object-cover"
                  />
                )}
                <h2 className="mb-2 text-xl font-bold text-slate-100">{post.title}</h2>
                <p className="mb-4 text-sm text-slate-400 line-clamp-3">{post.excerpt}</p>
                <p className="text-xs text-slate-500">{formatDate(post.publishedAt ?? post.createdAt)}</p>
              </Link>
            ))}
          </div>
          <Pagination
            page={page}
            totalPages={totalPages}
            filters={searchParams}
            basePath="/blog"
            ariaLabel="Blog pagination"
          />
        </>
      )}
    </div>
  );
}
