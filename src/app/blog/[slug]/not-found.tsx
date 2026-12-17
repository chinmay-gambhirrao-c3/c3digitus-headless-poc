import Link from "next/link";

export default function PostNotFound() {
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-12">
      <h1 className="text-2xl font-semibold">Post not found</h1>
      <p className="mt-4">This post does not exist or is no longer published.</p>
      <Link href="/blog" className="mt-6 inline-block underline">
        Back to the blog
      </Link>
    </main>
  );
}
