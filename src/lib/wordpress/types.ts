// Subset of the WordPress REST API post object (wp/v2/posts) that this PoC uses.
// Full schema: https://developer.wordpress.org/rest-api/reference/posts/

export interface WPRendered {
  rendered: string;
}

export interface WPPost {
  id: number;
  slug: string;
  date: string;
  modified: string;
  link: string;
  title: WPRendered;
  excerpt: WPRendered;
  content: WPRendered;
}

/** Post fields needed for the /blog listing (no content). */
export type WPPostSummary = Pick<WPPost, "id" | "slug" | "date" | "title" | "excerpt">;
