// Run with: npm test  (Node >= 22.18 strips the TypeScript types natively)
import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeContent, sanitizeInline, toPlainText } from "./sanitize.ts";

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
