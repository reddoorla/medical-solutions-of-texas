import { test, expect, type Page } from "@playwright/test";
import { measure } from "@reddoorla/maintenance/smoke";
import { emptyCookies } from "./empty";

// Pin the code's wording whatever is published in Prismic (./empty).
test.beforeEach(({ context, baseURL }) => emptyCookies(context, baseURL));

// No page may be wider than a phone or a tablet. On 2026-10-28 the home page's
// 50px "support-text" words ("UNDERSTANDING", "TRANSPARENCY") and /about's
// `text-nowrap` team names ran past a 390px screen, and past their half-width
// columns and 288px cards on tablets: WebKit scrolled sideways and Chromium's
// mobile emulation zoomed the whole page out to fit, which hid it from the
// fleet's `scrollWidth > innerWidth` check. A plain desktop context at the
// device width has no such zoom, so the overflow shows up as
// scrollWidth > clientWidth. Text an ancestor clips (the end-user copy's fixed
// `w-80` at 320px) widens nothing but is still cut off, so text that straddles
// the edge fails too. Text wholly past it (a closed menu, a parked slide) and
// text the browser does not paint are not cuts.
//
// measure() is the fleet's shared check (reddoorla/reddoor-maintenance#1934), which
// carries fixture tests for each of these rules.
const ROUTES = ["/", "/about", "/process", "/partners", "/resources", "/contact"];
const WIDTHS = [320, 390, 768, 820, 1024];

async function gotoHydrated(page: Page, path: string) {
  // The layout used to server-render the desktop links and swap in the menu
  // button on hydration, so this waited for the swap; since #102 CSS chooses,
  // and the prerendered nav is already the phone's.
  await page.goto(path, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
}

for (const width of WIDTHS) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });

    for (const path of ROUTES) {
      test(`${path} has no horizontal overflow`, async ({ page }) => {
        await gotoHydrated(page, path);
        const { scrollWidth, clientWidth, cut } = await measure(page);
        expect(scrollWidth, `page is wider than ${clientWidth}px`).toBeLessThanOrEqual(clientWidth);
        expect(cut, `text past the ${clientWidth}px edge`).toEqual([]);
      });
    }
  });
}
