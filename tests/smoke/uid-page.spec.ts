import { test, expect } from "@playwright/test";
import { empty } from "./empty";

// The `[uid]` catch-all, which renders a Prismic `page` document's slices. No
// live document has a slice, so until this fixture nothing rendered SliceZone or
// PrismicRichText, the components @prismicio/svelte's major bumps change (#125).
test("a Prismic page renders its RichText slice, and carries the footer", async ({ request }) => {
  const cookie = `${empty().cookie}; msot-uid-fixture=1`;
  const res = await request.get("/fixture-page", { headers: { cookie } });
  expect(res.status()).toBe(200);
  const html = (await res.text())
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\s+/g, " ");
  expect(html).toMatch(/<h2[^>]*>Fixture slice heading<\/h2>/);
  expect(html).toMatch(/<strong[^>]*>bold<\/strong>/);
  expect(html).toMatch(/<a [^>]*href="https:\/\/example\.com\/fixture"[^>]*>linked<\/a>/);
  // The slice's own label component, not the library's <span class="codespan">.
  expect(html).toMatch(/<code>code<\/code>/);
  expect(html).toMatch(/<li[^>]*>Fixture bullet<\/li>/);
  // The identity footer every other page has (Developer Brief Part 2, §12d; #152).
  expect(html.match(/data-testid="footer-identity"/g)).toHaveLength(1);
});

test("without the fixture, an unknown address is still a 404", async ({ request }) => {
  expect((await request.get("/fixture-page")).status()).toBe(404);
});

test("only a preview session loads the Prismic toolbar, version 5", async ({ request }) => {
  const toolbar = /https:\/\/static\.cdn\.prismic\.io\/prismic\.js\?repo=msot&(?:amp;)?v=5"/;
  const page = async (cookie: string) =>
    (
      await request.get("/about", { headers: { cookie: `${empty("about").cookie}; ${cookie}` } })
    ).text();
  expect(await page("x=1")).not.toContain("static.cdn.prismic.io/prismic.js");
  // An inactive preview cookie, so the page still reads the published content.
  expect(await page("io.prismic.preview=%7B%22_tracker%22%3A%22t%22%7D")).toMatch(toolbar);
  // A shared session (`?session=`) is followed by its own cookie.
  expect(await page("io.prismic.previewSession=s")).toMatch(toolbar);
});
