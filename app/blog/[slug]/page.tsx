import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DOMPurify from "isomorphic-dompurify";
import { prisma } from "@/lib/prisma";
import SafeImage from "@/components/SafeImage";
import JobCard from "@/app/components/JobCard";
import {
  CONTACT_EMAIL,
  FALLBACK_LOGO_URL,
  SITE_NAME,
  SITE_URL,
} from "@/lib/agent";

type Params = { params: Promise<{ slug: string }> };

const BASE_URL = SITE_URL.replace(/\/+$/, "");
const LOGO_URL = FALLBACK_LOGO_URL;

function absoluteUrl(path: string): string {
  return `${BASE_URL}${path}`;
}

export async function generateMetadata({ params: p }: Params): Promise<Metadata> {
  const params = await p;
  const post = await fetchPost(params.slug);
  if (!post) {
    return {
      title: "Article not found",
      description: "The requested Ameel AI article could not be found.",
      robots: { index: false, follow: false },
    };
  }

  const description = post.metaDescription || post.excerpt || `Read ${post.title} on Ameel AI.`;
  const url = `/blog/${post.slug}`;
  const publishedTime = (post.publishedAt ?? post.createdAt).toISOString();

  return {
    title: post.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: post.title,
      description,
      url,
      type: "article",
      siteName: SITE_NAME,
      publishedTime,
      modifiedTime: post.updatedAt.toISOString(),
      images: post.featuredImage
        ? [{ url: post.featuredImage, alt: `Cover image for ${post.title}` }]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description,
      images: post.featuredImage ? [post.featuredImage] : undefined,
    },
  };
}

function fetchPost(slug: string) {
  return prisma.blogPost.findFirst({
    where: { slug, published: true },
    include: {
      author: {
        select: {
          email: true,
          expertProfile: {
            select: {
              fullName: true,
              linkedin: true,
              linkedInUrl: true,
              website: true,
              websiteUrl: true,
            },
          },
        },
      },
    },
  });
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function isExpiredOpportunity(job: { datePosted: Date | null; createdAt: Date }): boolean {
  const postedAt = job.datePosted ?? job.createdAt;
  const expiresAt = new Date(
    postedAt.getTime() + 60 * 24 * 60 * 60 * 1000,
  );
  return Date.now() > expiresAt.getTime();
}

function breadcrumbJsonLd(title: string, slug: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
      { "@type": "ListItem", position: 2, name: "Blog", item: absoluteUrl("/blog") },
      { "@type": "ListItem", position: 3, name: title, item: absoluteUrl(`/blog/${slug}`) },
    ],
  };
}

function toTagList(tags: unknown): string[] {
  return Array.isArray(tags) ? tags.map((tag) => String(tag)) : [];
}

export default async function BlogPostPage({ params: p }: Params) {
  const params = await p;
  const post = await fetchPost(params.slug);

  if (!post) {
    notFound();
  }

  const authorProfile = post.author.expertProfile;
  const authorName = authorProfile?.fullName ?? post.author.email;
  const authorUrl = authorProfile?.websiteUrl ?? authorProfile?.website ?? authorProfile?.linkedInUrl ?? authorProfile?.linkedin ?? undefined;
  const publishedAt = post.publishedAt ?? post.createdAt;
  const articleUrl = absoluteUrl(`/blog/${post.slug}`);

  const [relatedPosts, activeJobs] = await Promise.all([
    prisma.blogPost.findMany({
      where: { published: true, NOT: { id: post.id } },
      orderBy: { publishedAt: "desc" },
      select: { slug: true, title: true, excerpt: true, publishedAt: true, createdAt: true },
      take: 3,
    }),
    prisma.jobOffer.findMany({
      where: { slug: { not: null } },
      include: { platform: { select: { name: true, slug: true, logoUrl: true } } },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ]);
  const relatedJobs = activeJobs
    .filter((job) => !isExpiredOpportunity(job))
    .slice(0, 3);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.metaDescription || post.excerpt || undefined,
    url: articleUrl,
    mainEntityOfPage: { "@type": "WebPage", "@id": articleUrl },
    image: post.featuredImage ? [post.featuredImage] : [LOGO_URL],
    datePublished: publishedAt.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    author: {
      "@type": "Person",
      name: authorName,
      ...(authorUrl ? { url: authorUrl } : {}),
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: BASE_URL,
      logo: { "@type": "ImageObject", url: LOGO_URL },
    },
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([jsonLd, breadcrumbJsonLd(post.title, post.slug)]).replace(/</g, "\\u003c"),
        }}
      />

      <nav aria-label="Breadcrumb" className="text-sm text-slate-400">
        <ol className="flex flex-wrap items-center gap-2">
          <li><Link href="/" className="hover:text-white">Home</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link href="/blog" className="hover:text-white">Blog</Link></li>
          <li aria-hidden="true">/</li>
          <li className="text-slate-200" aria-current="page">{post.title}</li>
        </ol>
      </nav>

      <article className="mx-auto flex w-full max-w-3xl flex-col gap-8">
        {post.featuredImage && (
          <SafeImage
            src={post.featuredImage}
            alt={`Cover image for ${post.title}`}
            width={1200}
            height={630}
            sizes="(min-width: 1280px) 1152px, 100vw"
            priority
            className="w-full rounded-card border border-white/10 object-cover"
          />
        )}

        <section className="rounded-card border border-white/10 bg-slate-800 p-6 sm:p-8">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">{post.title}</h1>
          <p className="mt-4 text-sm text-slate-400">
            By <span className="font-semibold text-slate-200">{authorName}</span>{" · "}
            {formatDate(publishedAt)}
          </p>
          {post.excerpt && (
            <p className="mt-4 text-base leading-relaxed text-slate-300">{post.excerpt}</p>
          )}
        </section>

        <section className="rounded-card border border-white/10 bg-slate-800 p-6 sm:p-8">
          <div
            className="prose prose-invert prose-sm max-w-none text-slate-300 prose-headings:text-white prose-a:text-blue-400"
            dangerouslySetInnerHTML={{
              __html: DOMPurify.sanitize(post.content, {
                ADD_ATTR: ["target", "rel"],
              }),
            }}
          />
        </section>

        <section className="mt-8">
          <h2 className="text-2xl font-bold text-slate-100">Related Articles</h2>
          {relatedPosts.length === 0 ? (
            <p className="mt-3 text-sm text-slate-400">More Ameel AI guides are on the way.</p>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {relatedPosts.map((related) => (
                <Link
                  key={related.slug}
                  href={`/blog/${related.slug}`}
                  className="rounded-xl border border-slate-800 bg-slate-900/40 p-5 transition-colors hover:border-slate-600"
                >
                  <h3 className="text-sm font-semibold text-slate-100">{related.title}</h3>
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-400">
                    {related.excerpt}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </article>

      <section className="mx-auto w-full max-w-5xl rounded-card border border-slate-800 bg-slate-900/30 p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-100">Related Remote Opportunities</h2>
            <p className="mt-2 text-sm text-slate-400">
              Put this guide into practice with vetted AI work from trusted platforms.
            </p>
          </div>
          <Link href="/opportunities" className="text-sm font-semibold text-blue-400 hover:text-blue-300">
            Browse all opportunities →
          </Link>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          {relatedJobs.map((job) => (
            <JobCard
              key={job.id}
              title={job.title}
              labName={job.platform.name}
              tags={toTagList(job.tags)}
              slug={job.slug}
              location={job.region ?? job.jobLocationType}
              logoUrl={job.platform.logoUrl}
              badge={job.badge}
              jobId={job.id}
              saved={false}
            />
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-3xl text-center text-sm text-slate-400">
        Questions about this guide or an opportunity? Email{" "}
        <a className="text-blue-400 hover:text-blue-300" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </section>
    </div>
  );
}
