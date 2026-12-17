import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPostBySlug, getPosts } from "@/lib/wordpress/client";
import { formatWPDate } from "@/lib/wordpress/format";
import { sanitizeContent, sanitizeInline, toPlainText } from "@/lib/wordpress/sanitize";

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
  return {
    title: `${toPlainText(post.title.rendered)} | C3 Digitus Headless PoC`,
    description: toPlainText(post.excerpt.rendered),
    alternates: { canonical: post.link },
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
        <time dateTime={post.date} className="mt-2 block text-sm text-zinc-500">
          {formatWPDate(post.date)}
        </time>
        <div
          className="wp-content mt-8 leading-7"
          dangerouslySetInnerHTML={{ __html: sanitizeContent(post.content.rendered) }}
        />
      </article>
    </main>
  );
}
