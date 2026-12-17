import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { toPlainText } from "./sanitize";
import type { FeaturedImage, WPPost, WPPostRaw, WPPostSummary } from "./types";

// Public, read-only API. No credentials are used or needed.
const API_URL = (
  process.env.WORDPRESS_API_URL ?? "https://c3digitus.com/wp-json/wp/v2"
).replace(/\/+$/, "");

const TIMEOUT_MS = 10_000;

// Embedded data, trimmed with _fields so only the links we embed are kept.
const EMBED = "_embed=wp:featuredmedia,author,wp:term";
const EMBED_FIELDS = "_links.wp:featuredmedia,_links.author,_links.wp:term,_embedded";
const BASE_FIELDS = "id,slug,date,date_gmt,modified,modified_gmt,link,title,excerpt";

// WordPress slugs are lowercase ASCII words joined by - or _ (all 108 live slugs match).
const SLUG_RE = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;
export const isValidSlug = (slug: string) => slug.length <= 200 && SLUG_RE.test(slug);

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

function toFeaturedImage(raw: WPPostRaw, size: string): FeaturedImage | null {
  const media = raw._embedded?.["wp:featuredmedia"]?.[0];
  if (!media || !("source_url" in media)) return null; // none, or not public
  const sized = media.media_details?.sizes?.[size];
  const src = sized?.source_url ?? media.source_url;
  const width = sized?.width ?? media.media_details?.width;
  const height = sized?.height ?? media.media_details?.height;
  if (!width || !height) return null; // dimensions are required to avoid layout shift
  return { src, width, height, alt: media.alt_text.trim() || toPlainText(raw.title.rendered) };
}

const toSummary = (raw: WPPostRaw, imageSize: string): WPPostSummary => ({
  id: raw.id,
  slug: raw.slug,
  date: raw.date,
  title: raw.title,
  excerpt: raw.excerpt,
  featuredImage: toFeaturedImage(raw, imageSize),
});

export async function getPosts(page = 1, perPage = 10): Promise<WPPostSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("posts");
  const raw = await wpFetch<WPPostRaw[]>(
    `/posts?page=${page}&per_page=${perPage}&${EMBED}&_fields=${BASE_FIELDS},${EMBED_FIELDS}`,
  );
  return raw.map((p) => toSummary(p, "medium_large"));
}

async function fetchPostBySlug(slug: string): Promise<WPPost | null> {
  "use cache";
  cacheTag("posts", `post:${slug}`);
  const [raw] = await wpFetch<WPPostRaw[]>(
    `/posts?slug=${slug}&${EMBED}&_fields=${BASE_FIELDS},content,${EMBED_FIELDS}`,
  );
  if (!raw?.content) {
    // Not published (yet): cache briefly so a newly published slug works within ~1 minute,
    // not ~1 hour. Costs at most one WordPress request per unknown valid slug per minute.
    cacheLife("minutes");
    return null;
  }
  cacheLife("hours");
  return {
    ...toSummary(raw, "full"),
    publishedAt: `${raw.date_gmt}Z`,
    modifiedAt: raw.modified_gmt > raw.date_gmt ? `${raw.modified_gmt}Z` : null,
    modified: raw.modified,
    link: raw.link,
    content: raw.content,
    author: raw._embedded?.author?.[0]?.name ?? null,
    categories: (raw._embedded?.["wp:term"] ?? [])
      .flat()
      .filter((t) => t.taxonomy === "category")
      .map((t) => toPlainText(t.name)),
  };
}

/** Returns null for malformed slugs (no API call, no cache entry) or unknown posts. */
export async function getPostBySlug(slug: string): Promise<WPPost | null> {
  return isValidSlug(slug) ? fetchPostBySlug(slug) : null;
}
