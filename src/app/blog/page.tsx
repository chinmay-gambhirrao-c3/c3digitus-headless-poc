import type { Metadata } from "next";
import Link from "next/link";
import { getPosts } from "@/lib/wordpress/client";
import { formatWPDate } from "@/lib/wordpress/format";
import { sanitizeInline } from "@/lib/wordpress/sanitize";

export const metadata: Metadata = {
  title: "Blog | C3 Digitus Headless PoC",
  description: "Latest posts from the C3 Digitus WordPress blog, rendered by Next.js.",
};

export default async function BlogPage() {
  // shortcut: first 10 posts only, add pagination when the real UI is built.
  const posts = await getPosts();

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-12">
      <h1 className="text-3xl font-semibold">Blog</h1>
      {posts.length === 0 ? (
        <p className="mt-8">No posts found.</p>
      ) : (
        <ul className="mt-8 space-y-8">
          {posts.map((post, index) => (
            <li key={post.id}>
              <article>
                {post.featuredImage && (
                  <Link href={`/blog/${post.slug}`} tabIndex={-1} aria-hidden="true">
                    {/* Plain <img>: see the note in [slug]/page.tsx. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={post.featuredImage.src}
                      width={post.featuredImage.width}
                      height={post.featuredImage.height}
                      alt={post.featuredImage.alt}
                      loading={index === 0 ? "eager" : "lazy"}
                      className="mb-4 h-auto w-full rounded"
                    />
                  </Link>
                )}
                <h2 className="text-xl font-semibold">
                  <Link href={`/blog/${post.slug}`} className="hover:underline">
                    <span dangerouslySetInnerHTML={{ __html: sanitizeInline(post.title.rendered) }} />
                  </Link>
                </h2>
                <time dateTime={post.date} className="text-sm text-zinc-500">
                  {formatWPDate(post.date)}
                </time>
                <p
                  className="mt-2 text-zinc-700 dark:text-zinc-300"
                  dangerouslySetInnerHTML={{ __html: sanitizeInline(post.excerpt.rendered) }}
                />
              </article>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
