import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-24">
      <h1 className="text-3xl font-semibold">C3 Digitus Headless WordPress PoC</h1>
      <p className="mt-4 text-zinc-600 dark:text-zinc-400">
        Blog content is managed in WordPress and rendered here by Next.js through the
        WordPress REST API.
      </p>
      <Link href="/blog" className="mt-8 inline-block underline">
        View the blog →
      </Link>
    </main>
  );
}
