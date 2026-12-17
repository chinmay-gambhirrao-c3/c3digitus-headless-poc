// Run with: npm test  (Node >= 22.18 strips the TypeScript types natively)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  extractJsonLd,
  sanitizeContent,
  sanitizeInline,
  serializeJsonLd,
  toLocalHref,
  toPlainText,
} from "./sanitize.ts";

test("sanitizeContent strips scripts, handlers and javascript: URLs", () => {
  const out = sanitizeContent(
    `<p onclick="x()">Hi<script>alert(1)</script></p>` +
      `<img src="https://a.test/i.png" onerror="alert(1)">` +
      `<a href="javascript:alert(1)">x</a><iframe src="https://evil.test"></iframe>` +
      `<div class="elementor-x" style="color:red" data-id="1">ok</div>`,
  );
  assert.equal(
    out,
    `<p>Hi</p><img src="https://a.test/i.png" /><a>x</a><div>ok</div>`,
  );
});

test("sanitizeContent adds rel to target=_blank links", () => {
  assert.equal(
    sanitizeContent(`<a href="https://a.test" target="_blank">x</a>`),
    `<a href="https://a.test" target="_blank" rel="noopener noreferrer">x</a>`,
  );
});

test("sanitizeInline keeps only basic formatting", () => {
  assert.equal(sanitizeInline(`<p>A <b>b</b> <img src=x onerror=y></p>`), `A <b>b</b> `);
});

test("toPlainText decodes entities", () => {
  assert.equal(toPlainText(`A &amp; B&#8217;s <b>x</b>`), "A & B’s x");
});

test("sanitizeContent keeps FAQ <details>/<summary> with only the open attribute", () => {
  assert.equal(
    sanitizeContent(
      `<details id="x" class="e-n" open ontoggle="alert(1)"><summary tabindex="0" aria-expanded="true">Q?</summary><p>A</p></details>`,
    ),
    `<details open><summary>Q?</summary><p>A</p></details>`,
  );
});

test("toLocalHref rewrites live blog post URLs only", () => {
  assert.equal(toLocalHref("https://c3digitus.com/blog/core-web-vitals-guide/"), "/blog/core-web-vitals-guide");
  assert.equal(toLocalHref("https://www.c3digitus.com/blog/a-b/#faq"), "/blog/a-b#faq");
  assert.equal(toLocalHref("https://c3digitus.com/contact/"), "https://c3digitus.com/contact/");
  assert.equal(toLocalHref("https://c3digitus.com/blog/category/seo/"), "https://c3digitus.com/blog/category/seo/");
  assert.equal(toLocalHref("https://example.com/blog/x/"), "https://example.com/blog/x/");
  assert.equal(toLocalHref("https://c3digitus.com.evil.test/blog/x/"), "https://c3digitus.com.evil.test/blog/x/");
});

test("sanitizeContent rewrites internal links inside content", () => {
  assert.equal(
    sanitizeContent(`<a href="https://c3digitus.com/blog/x-y/">x</a>`),
    `<a href="/blog/x-y">x</a>`,
  );
});

test("sanitizeContent wraps tables in a focusable scroll container", () => {
  assert.equal(
    sanitizeContent(`<table style="width:100%"><tr><td>1</td></tr></table>`),
    `<div class="table-scroll" tabindex="0"><table><tr><td>1</td></tr></table></div>`,
  );
});

test("extractJsonLd keeps only valid, allowlisted, unique schema.org blocks", () => {
  const ld = (o) => `<script type="application/ld+json">${typeof o === "string" ? o : JSON.stringify(o)}</script>`;
  const faq = { "@context": "https://schema.org", "@type": "FAQPage", "@id": "u#faq" };
  const html =
    ld(faq) +
    ld(faq) + // duplicate @id
    ld("{not json") +
    ld({ "@context": "https://evil.test", "@type": "FAQPage" }) +
    ld({ "@context": "https://schema.org", "@type": "Product" }) +
    ld([faq]) +
    `<script>alert(1)</script>`;
  assert.deepEqual(extractJsonLd(html), [faq]);
});

test("serializeJsonLd escapes < so the payload cannot close the script tag", () => {
  const out = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
  assert.ok(!out.includes("<"));
  assert.equal(JSON.parse(out).name, "</script><script>alert(1)</script>");
});
