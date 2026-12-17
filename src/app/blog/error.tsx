"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";

export default function BlogError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-12">
      <h1 className="text-2xl font-semibold">Blog is temporarily unavailable</h1>
      <p className="mt-4">We could not load posts from WordPress. Please try again shortly.</p>
      <button type="button" onClick={() => retry()} className="mt-6 underline">
        Try again
      </button>
    </main>
  );
}
