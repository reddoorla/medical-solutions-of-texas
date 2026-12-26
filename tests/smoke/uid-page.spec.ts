import { test, expect } from "@playwright/test";
import { addFixtureCookies, empty } from "./empty";

// The `[uid]` catch-all, which renders a Prismic `page` document's slices. No
// live document has a slice, so until this fixture nothing rendered SliceZone or
// PrismicRichText, the components @prismicio/svelte's major bumps change (#125).
test.describe("as the server sends it", () => {
  test.use({ javaScriptEnabled: false });

  test("a Prismic page renders its RichText slice, and carries the footer", async ({
    page,
    context,
    baseURL,
  }) => {
    await addFixtureCookies(context, baseURL, "uid");
    const res = await page.goto("/fixture-page");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h2", { hasText: /^Fixture slice heading$/ })).toHaveCount(1);
    await expect(page.locator("strong", { hasText: /^bold$/ })).toHaveCount(1);
    await expect(
      page.locator('a[href="https://example.com/fixture"]', { hasText: /^linked$/ }),
    ).toHaveCount(1);
    // The slice's own label component, not the library's <span class="codespan">.
    await expect(page.locator("code", { hasText: /^code$/ })).toHaveCount(1);
    await expect(page.locator("li", { hasText: /^Fixture bullet$/ })).toHaveCount(1);
    // The identity footer every other page has (Developer Brief Part 2, §12d; #152).
    await expect(page.getByTestId("footer-identity")).toHaveCount(1);
  });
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
