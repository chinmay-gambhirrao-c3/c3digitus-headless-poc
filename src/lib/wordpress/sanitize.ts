import sanitizeHtml from "sanitize-html";

// Links to posts on the live blog, e.g. https://c3digitus.com/blog/some-post/#faq
const BLOG_POST_URL = /^https?:\/\/(?:www\.)?c3digitus\.com\/blog\/([a-z0-9]+(?:[-_][a-z0-9]+)*)\/?(#[\w-]*)?$/i;

/** Rewrites live blog post URLs to local /blog/<slug> routes; other URLs are returned unchanged. */
export function toLocalHref(href: string): string {
  const m = BLOG_POST_URL.exec(href.trim());
  return m ? `/blog/${m[1].toLowerCase()}${m[2] ?? ""}` : href;
}

// Allowlist for post bodies. Elementor classes, inline styles and data-* attributes
// are dropped: they only matter with Elementor's CSS/JS, which this PoC does not load.
const CONTENT_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    ...sanitizeHtml.defaults.allowedTags,
    "img",
    "picture",
    "source",
    "details", // Elementor nested accordion (FAQ) uses native <details>/<summary>
    "summary",
  ],
  allowedAttributes: {
    a: ["href", "name", "target", "rel", "title"],
    img: ["src", "srcset", "sizes", "alt", "title", "width", "height", "loading"],
    source: ["srcset", "sizes", "type", "media"],
    th: ["colspan", "rowspan", "scope"],
    td: ["colspan", "rowspan"],
    ol: ["start", "reversed"],
    details: ["open"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => {
      const a = { ...attribs };
      if (a.href) a.href = toLocalHref(a.href);
      if (a.target === "_blank") a.rel = "noopener noreferrer";
      return { tagName, attribs: a };
    },
  },
};

const INLINE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ["b", "strong", "i", "em", "br"],
  allowedAttributes: {},
};

/** Sanitized HTML for a post body (content.rendered). */
export const sanitizeContent = (html: string) =>
  sanitizeHtml(html, CONTENT_OPTIONS)
    // Added after sanitizing (sanitized tables carry no attributes): a focusable
    // wrapper lets wide tables scroll horizontally, including by keyboard.
    .replaceAll("<table>", '<div class="table-scroll" tabindex="0"><table>')
    .replaceAll("</table>", "</table></div>");

/** Sanitized HTML for titles and excerpts: basic inline formatting only. */
export const sanitizeInline = (html: string) => sanitizeHtml(html, INLINE_OPTIONS);

/** Plain text (e.g. for <title> / meta description), entities decoded. */
export const toPlainText = (html: string) =>
  sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

// Structured data types the posts embed via Elementor HTML widgets.
const JSON_LD_TYPES = new Set(["BreadcrumbList", "FAQPage", "HowTo", "ItemList", "WebPage", "Person"]);
const JSON_LD_SCRIPT = /<script[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

/**
 * JSON-LD blocks found in the raw post HTML, kept only if they parse as JSON, use the
 * schema.org context and an allowlisted @type. De-duplicated by @id (or full content).
 */
export function extractJsonLd(html: string): Record<string, unknown>[] {
  const seen = new Set<string>();
  const out: Record<string, unknown>[] = [];
  for (const [, body] of html.matchAll(JSON_LD_SCRIPT)) {
    let data: unknown;
    try {
      data = JSON.parse(body);
    } catch {
      continue;
    }
    if (typeof data !== "object" || data === null || Array.isArray(data)) continue;
    const obj = data as Record<string, unknown>;
    if (typeof obj["@context"] !== "string" || !/^https?:\/\/schema\.org\/?$/.test(obj["@context"])) continue;
    if (typeof obj["@type"] !== "string" || !JSON_LD_TYPES.has(obj["@type"])) continue;
    const key = typeof obj["@id"] === "string" ? obj["@id"] : JSON.stringify(obj);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(obj);
  }
  return out;
}

/** Serializes JSON-LD for a <script> tag; `<` is escaped so the payload cannot close the tag. */
export const serializeJsonLd = (data: Record<string, unknown>) =>
  JSON.stringify(data).replace(/</g, "\\u003c");
