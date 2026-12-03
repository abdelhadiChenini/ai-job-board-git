import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DOMPurify from "isomorphic-dompurify";
import { prisma } from "@/lib/prisma";
import SafeImage from "@/components/SafeImage";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params: p }: Params): Promise<Metadata> {
  const params = await p;
  const post = await fetchPost(params.slug);
  if (!post) {
    return { title: "Article" };
  }
  return {
    title: post.title,
    description: post.metaDescription || post.excerpt || undefined,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      title: post.title,
      description: post.metaDescription || post.excerpt || undefined,
      images: post.featuredImage ? [post.featuredImage] : undefined,
    },
  };
}

function fetchPost(slug: string) {
  return prisma.blogPost.findFirst({
    where: { slug, published: true },
    include: {
      author: { select: { email: true, expertProfile: { select: { fullName: true } } } },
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

export default async function BlogPostPage({ params: p }: Params) {
  const params = await p;
  const post = await fetchPost(params.slug);

  if (!post) {
    notFound();
  }

  const authorName = post.author.expertProfile?.fullName ?? post.author.email;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt || post.metaDescription,
    datePublished: (post.publishedAt ?? post.createdAt).toISOString(),
    dateModified: post.updatedAt.toISOString(),
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `/blog/${post.slug}`,
    },
    author: {
      "@type": "Person",
      name: authorName,
    },
  };

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {post.featuredImage && (
        <SafeImage
          src={post.featuredImage}
          alt=""
          width={1200}
          height={630}
          sizes="(min-width: 1280px) 1152px, 100vw"
          priority
          className="w-full rounded-card border border-white/10 object-cover"
        />
      )}

      <section className="rounded-card border border-white/10 bg-slate-800 p-6 sm:p-8">
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          {post.title}
        </h1>
        <p className="mt-4 text-sm text-slate-400">
          By <span className="font-semibold text-slate-200">{authorName}</span>
          {" · "}
          {formatDate(post.publishedAt ?? post.createdAt)}
        </p>
        {post.excerpt && (
          <p className="mt-4 text-base leading-relaxed text-slate-300">
            {post.excerpt}
          </p>
        )}
      </section>

      <section className="rounded-card border border-white/10 bg-slate-800 p-6 sm:p-8">
        <div
          className="prose prose-invert prose-sm max-w-none text-slate-300 prose-headings:text-white prose-a:text-blue-400"
          dangerouslySetInnerHTML={{
            // ADD_ATTR preserves the editor's target="_blank" and the paired
            // rel="noopener noreferrer" from being dropped.
            __html: DOMPurify.sanitize(post.content, {
              ADD_ATTR: ["target", "rel"],
            }),
          }}
        />
      </section>
    </article>
  );
}