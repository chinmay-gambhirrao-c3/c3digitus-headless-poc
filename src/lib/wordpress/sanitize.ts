import sanitizeHtml from "sanitize-html";

// Allowlist for post bodies. Elementor classes, inline styles and data-* attributes
// are dropped: they only matter with Elementor's CSS/JS, which this PoC does not load.
const CONTENT_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [...sanitizeHtml.defaults.allowedTags, "img", "picture", "source"],
  allowedAttributes: {
    a: ["href", "name", "target", "rel", "title"],
    img: ["src", "srcset", "sizes", "alt", "title", "width", "height", "loading"],
    source: ["srcset", "sizes", "type", "media"],
    th: ["colspan", "rowspan", "scope"],
    td: ["colspan", "rowspan"],
    ol: ["start", "reversed"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) =>
      attribs.target === "_blank"
        ? { tagName, attribs: { ...attribs, rel: "noopener noreferrer" } }
        : { tagName, attribs },
  },
};

const INLINE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ["b", "strong", "i", "em", "br"],
  allowedAttributes: {},
};

/** Sanitized HTML for a post body (content.rendered). */
export const sanitizeContent = (html: string) => sanitizeHtml(html, CONTENT_OPTIONS);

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
