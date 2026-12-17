# C3 Digitus Headless WordPress PoC

Proof of concept: blog content stays in WordPress, Next.js (App Router, TypeScript)
renders the public `/blog` pages from the WordPress REST API. Not the final site; not deployed.

## Run it

```bash
npm install
cp .env.example .env.local   # optional: the same URL is the built-in default
npm run build                # fetches real posts from WordPress at build time
npm start                    # http://localhost:3000
```

`npm run dev` works too. `npm test` runs the HTML-sanitizer tests, `npm run lint` runs ESLint.

| Route | What it shows |
|---|---|
| `/` | PoC landing page, link to the blog |
| `/blog` | Latest 10 published posts (title, date, excerpt) |
| `/blog/[slug]` | One post, using the existing WordPress slug |

## How it works

- `src/lib/wordpress/client.ts` — server-only (`import "server-only"`) client. Reads
  `WORDPRESS_API_URL` (no `NEXT_PUBLIC_` prefix, never sent to the browser), falls back to
  `https://c3digitus.com/wp-json/wp/v2`. Only anonymous `GET /posts` requests; no credentials.
  10 s timeout; non-2xx or network errors throw `WordPressError`.
- Caching uses Next.js 16 Cache Components (`cacheComponents: true`): each fetch function has
  `"use cache"`, `cacheLife("hours")` and `cacheTag("posts")`, so pages refresh at most hourly.
- `/blog/[slug]` prerenders the 10 latest posts at build time. Older/new slugs render on first
  request (showing `blog/loading.tsx`) and are then cached. Prerendering all ~108 posts at once
  made the shared WordPress host return HTTP 500s, so the build deliberately stays light.
- All WordPress HTML is sanitized server-side with
  [`sanitize-html`](https://www.npmjs.com/package/sanitize-html) (`src/lib/wordpress/sanitize.ts`)
  before `dangerouslySetInnerHTML`: allowlisted tags only; scripts, iframes, event handlers,
  `javascript:` URLs, `class`, `style` and `data-*` are removed.
- `blog/error.tsx` shows a "temporarily unavailable" message with retry when WordPress fails;
  `blog/[slug]/not-found.tsx` handles unknown slugs.
- Requests use `_embed=wp:featuredmedia,author,wp:term`, trimmed with `_fields`, to get the
  featured image (URL, size, alt text; falls back to the post title), author and categories.
- Slugs are validated (`^[a-z0-9]+(?:[-_][a-z0-9]+)*$`, max 200) before any API call or cache
  entry; malformed slugs go straight to the not-found page.
- Post HTML transforms (all after/inside sanitization): FAQ `<details>`/`<summary>` are kept
  (only `open` allowed); links to `https://c3digitus.com/blog/<slug>/` become `/blog/<slug>`
  (other links unchanged); tables get a focusable horizontal-scroll wrapper.
- SEO: Open Graph `article` tags (featured image, `published_time`, `modified_time` only when the
  post was edited after publishing, author, section) and a Twitter card. Canonical and `og:url`
  stay on the WordPress URL. The post's own JSON-LD blocks (BreadcrumbList, FAQPage, HowTo,
  ItemList, WebPage, Person) are re-output only if they parse as JSON, use the schema.org context
  and an allowlisted `@type`; duplicates (same `@id`) are dropped and `<` is escaped. No other
  structured data is generated.

## Known limitations

- **Elementor styling is not reproduced.** Post bodies (`content.rendered`) are Elementor
  markup (nested `elementor-*` containers, inline styles). Elementor's CSS/JS is not loaded and
  the sanitizer strips classes/styles, so posts render as plain semantic HTML (headings,
  paragraphs, lists, tables, images, links) with minimal styles from `.wp-content` in
  `globals.css`. FAQ accordions work as native `<details>`; embeds (iframes, e.g. YouTube) and
  other Elementor widgets (tabs, sliders) would be dropped (none in the 20 latest posts). Inline
  table styles (header colours, centring) are replaced by our own table styles. A real build needs either Elementor-free post content (Gutenberg) or a
  deliberate mapping of the widgets used.
- Unknown slugs show the not-found page with a `noindex` meta tag but HTTP **200**, not 404,
  because the response has already started streaming (documented Next.js behaviour).
- Images are served directly from c3digitus.com (plain `<img>`, not `next/image`).
- No pagination, category/author pages, search, previews or webhooks.
- Metadata comes from the post title/excerpt, not Rank Math (see below), so titles and
  descriptions can differ from the live site's SEO title/description.
- WordPress `date` values (site local time) are shown as-is. Scheduled posts are not exposed by
  the public API until they are published.
- A slug requested before its post is published stays "not found" for up to ~1 minute after
  publishing (see the cached-404 section below).
- Content updates appear within about an hour (cache lifetime); there is no on-demand revalidation yet.

## X-Robots-Tag: noindex — findings

Checked on 2026-12-17 with read-only requests (nothing was changed):

| URL | `X-Robots-Tag` header | `<meta name="robots">` |
|---|---|---|
| `https://c3digitus.com/` | none | `follow, index, …` |
| `https://c3digitus.com/blog/<slug>/` | none | `follow, index, …` |
| `https://c3digitus.com/wp-json/` and `/wp-json/wp/v2/posts` | `noindex` | n/a (JSON) |

The `noindex` header applies **only to REST API (JSON) responses**, not to the public
WordPress pages, which are indexable. It does not affect this PoC's pages: Next.js renders its
own HTML and does not forward WordPress response headers. `robots.txt` only disallows
`/wp-admin/`. No WordPress SEO setting was touched.

Note for a future production rollout: the Next.js post pages currently set
`<link rel="canonical">` to the original WordPress URL, so search engines treat WordPress as the
primary copy while the PoC runs alongside it.

## Rank Math metadata — findings

Checked on 2026-12-17, read-only (no settings changed):

- `wp/v2/posts` returns no SEO fields: `meta` only contains `footnotes`; Rank Math does not
  register its post meta for the REST API.
- `GET /wp-json/rankmath/v1/getHead?url=…` returns `404 rest_no_route`: the route only exists when
  Rank Math's **Headless CMS Support** option is enabled (Rank Math → General Settings → Others).
- The other `rankmath/v1` routes are admin-authenticated write routes (`updateMeta`, `updateSettings`,
  …) and are not used.
- Options: (a) an admin enables Headless CMS Support, then the PoC can read the full Rank Math head
  per post; (b) keep generating metadata from title/excerpt/featured image (current). Scraping the
  live page's `<head>` is possible but fragile and doubles requests to the live site, so it is not used.

## Cached 404 — short lifetime for "not found"

Previously `fetchPostBySlug` cached `null` for `hours`, so a slug requested before the post was
published (e.g. a link shared early) kept returning "not found" for up to an hour after publishing.

Now, following the installed docs ("Conditional cache lifetimes" in `cacheLife.md`), it calls
`cacheLife("minutes")` when WordPress returns no post and `cacheLife("hours")` otherwise. Verified
response headers: not found → `s-maxage=60, stale-while-revalidate=3540`; found post →
`s-maxage=3600, stale-while-revalidate=82800`. The `minutes` profile is long enough to be
prerendered (only `seconds` is excluded).

- Gain: a new slug starts working within about a minute instead of an hour.
- Cost: each *valid-looking* unknown slug can trigger at most one WordPress request per minute (now
  one per hour). Malformed slugs never reach WordPress thanks to slug validation.
- The planned publish webhook (`revalidateTag("post:<slug>")`) would make this instant; the
  short not-found lifetime remains useful as a fallback.
