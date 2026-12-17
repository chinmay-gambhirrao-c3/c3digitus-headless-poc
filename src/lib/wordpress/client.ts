import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { WPPost, WPPostSummary } from "./types";

// Public, read-only API. No credentials are used or needed.
const API_URL = (
  process.env.WORDPRESS_API_URL ?? "https://c3digitus.com/wp-json/wp/v2"
).replace(/\/+$/, "");

const TIMEOUT_MS = 10_000;

export class WordPressError extends Error {}

async function wpFetch<T>(path: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (cause) {
    throw new WordPressError(`WordPress API unreachable: ${path}`, { cause });
  }
  if (!res.ok) {
    throw new WordPressError(`WordPress API ${res.status} ${res.statusText}: ${path}`);
  }
  return (await res.json()) as T;
}

export async function getPosts(page = 1, perPage = 10): Promise<WPPostSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("posts");
  return wpFetch<WPPostSummary[]>(
    `/posts?page=${page}&per_page=${perPage}&_fields=id,slug,date,title,excerpt`,
  );
}

/** Returns null when no published post has this slug. */
export async function getPostBySlug(slug: string): Promise<WPPost | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("posts", `post:${slug}`);
  const posts = await wpFetch<WPPost[]>(
    `/posts?slug=${encodeURIComponent(slug)}&_fields=id,slug,date,modified,link,title,excerpt,content`,
  );
  return posts[0] ?? null;
}

