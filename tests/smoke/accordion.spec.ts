import { test, expect } from "@playwright/test";
import { emptyCookies } from "./empty";

// Pin the code's wording whatever is published in Prismic (./empty).
test.beforeEach(({ context, baseURL }) => emptyCookies(context, baseURL));

// Two details of the accordions no other check would miss (#140).
for (const path of ["/about", "/process"]) {
  test(`${path}: no browser triangle beside the plus, and the question stays at the top`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path, { waitUntil: "networkidle" });
    const items = page.locator("details.accordian");
    expect(await items.count()).toBeGreaterThan(0);
    for (const item of await items.all()) {
      const summary = item.locator("summary");
      await expect(summary).toHaveCSS("list-style-type", "none");
      await summary.click();
      // Beside a taller answer the question keeps its own 80px row, so only
      // that row opens and closes it.
      await expect(summary).toHaveCSS("height", "80px");
    }
  });
}
