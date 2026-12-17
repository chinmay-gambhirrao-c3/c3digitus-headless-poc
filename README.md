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

## Known limitations

- **Elementor styling is not reproduced.** Post bodies (`content.rendered`) are Elementor
  markup (nested `elementor-*` containers, inline styles). Elementor's CSS/JS is not loaded and
  the sanitizer strips classes/styles, so posts render as plain semantic HTML (headings,
  paragraphs, lists, tables, images, links) with minimal styles from `.wp-content` in
  `globals.css`. Embeds (iframes, e.g. YouTube) and Elementor widgets (tabs, accordions,
  sliders) are dropped. A real build needs either Elementor-free post content (Gutenberg) or a
  deliberate mapping of the widgets used.
- Unknown slugs show the not-found page with a `noindex` meta tag but HTTP **200**, not 404,
  because the response has already started streaming (documented Next.js behaviour).
- Images are served directly from c3digitus.com (plain `<img>`, not `next/image`).
- No pagination, featured images, authors, categories, search, previews or webhooks.
- WordPress `date` values are shown as-is; scheduled posts already return `status: publish`
  from the API and appear here.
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
