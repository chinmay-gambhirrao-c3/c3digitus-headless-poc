import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPostBySlug, getPosts } from "@/lib/wordpress/client";
import { formatWPDate } from "@/lib/wordpress/format";
import {
  extractJsonLd,
  sanitizeContent,
  sanitizeInline,
  serializeJsonLd,
  toPlainText,
} from "@/lib/wordpress/sanitize";

// Prerender only the latest posts (same cached call as /blog) so a build doesn't send
// ~100 parallel requests to the shared WordPress host, which answers with 500s.
// Other slugs render on first request (wrapped by ../loading.tsx), then stay cached.
export async function generateStaticParams() {
  const posts = await getPosts();
  return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: "Post not found | C3 Digitus Headless PoC" };
  const title = toPlainText(post.title.rendered);
  const description = toPlainText(post.excerpt.rendered);
  const image = post.featuredImage;
  return {
    title: `${title} | C3 Digitus Headless PoC`,
    description,
    // Canonical and og:url stay on WordPress while the PoC runs alongside the live site.
    alternates: { canonical: post.link },
    openGraph: {
      type: "article",
      url: post.link,
      title,
      description,
      publishedTime: post.publishedAt,
      modifiedTime: post.modifiedAt ?? undefined,
      authors: post.author ? [post.author] : undefined,
      section: post.categories[0],
      images: image ? [{ url: image.src, width: image.width, height: image.height, alt: image.alt }] : undefined,
    },
    twitter: { card: image ? "summary_large_image" : "summary", title, description },
  };
}

export default async function PostPage({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-12">
      <Link href="/blog" className="text-sm hover:underline">
        ← All posts
      </Link>
      <article className="mt-6">
        <h1
          className="text-3xl font-semibold leading-tight"
          dangerouslySetInnerHTML={{ __html: sanitizeInline(post.title.rendered) }}
        />
        <p className="mt-3 text-sm text-zinc-500">
          {post.author && <span>By {post.author} · </span>}
          {post.categories.length > 0 && <span>{post.categories.join(", ")} · </span>}
          <span>
            Published <time dateTime={post.publishedAt}>{formatWPDate(post.date)}</time>
          </span>
          {post.modifiedAt && post.modified.slice(0, 10) !== post.date.slice(0, 10) && (
            <span>
              {" "}
              · Updated <time dateTime={post.modifiedAt}>{formatWPDate(post.modified)}</time>
            </span>
          )}
        </p>
        {post.featuredImage && (
          // Plain <img>: WordPress already serves sized files; next/image would need
          // images.remotePatterns in next.config and server-side re-optimization.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.featuredImage.src}
            width={post.featuredImage.width}
            height={post.featuredImage.height}
            alt={post.featuredImage.alt}
            fetchPriority="high"
            className="mt-6 h-auto w-full rounded"
          />
        )}
        <div
          className="wp-content mt-8 leading-7"
          dangerouslySetInnerHTML={{ __html: sanitizeContent(post.content.rendered) }}
        />
        {/* The post's own schema.org blocks (validated + escaped); no extra schema is generated. */}
        {extractJsonLd(post.content.rendered).map((data, i) => (
          <script
            key={i}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
          />
        ))}
      </article>
    </main>
  );
}
