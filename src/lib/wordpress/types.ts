// Subset of the WordPress REST API post object (wp/v2/posts) that this PoC uses.
// Full schema: https://developer.wordpress.org/rest-api/reference/posts/

export interface WPRendered {
  rendered: string;
}

interface WPMedia {
  source_url: string;
  alt_text: string;
  media_details?: {
    width?: number;
    height?: number;
    sizes?: Record<string, { source_url: string; width: number; height: number }>;
  };
}

interface WPTerm {
  taxonomy: string;
  name: string;
}

/** Raw post as returned with `_embed=wp:featuredmedia,author,wp:term`. */
export interface WPPostRaw {
  id: number;
  slug: string;
  date: string;
  date_gmt: string;
  modified: string;
  modified_gmt: string;
  link: string;
  title: WPRendered;
  excerpt: WPRendered;
  content?: WPRendered;
  _embedded?: {
    "wp:featuredmedia"?: (WPMedia | { code: string })[];
    author?: { name: string }[];
    "wp:term"?: WPTerm[][];
  };
}

export interface FeaturedImage {
  src: string;
  width: number;
  height: number;
  /** Media alt text, or the post title (plain text) when it is empty. */
  alt: string;
}

/** Post fields needed for the /blog listing (no content). */
export interface WPPostSummary {
  id: number;
  slug: string;
  date: string;
  title: WPRendered;
  excerpt: WPRendered;
  featuredImage: FeaturedImage | null;
}

export interface WPPost extends WPPostSummary {
  /** ISO 8601 UTC timestamp (from date_gmt). */
  publishedAt: string;
  /** ISO 8601 UTC (from modified_gmt); null unless edited after publishing (scheduled posts are edited before). */
  modifiedAt: string | null;
  modified: string;
  link: string;
  content: WPRendered;
  author: string | null;
  categories: string[];
}
