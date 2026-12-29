import { test, expect } from "@playwright/test";
import { emptyCookies } from "./empty";

// Pin the code's wording whatever is published in Prismic (./empty).
test.beforeEach(({ context, baseURL }) => emptyCookies(context, baseURL));

// The phone hero's words hang from the foot of the screen, and the logo is fixed
// at the top. On a short phone the first line slid up under the logo
// (reddoor-maintenance#2302: at 375×667 the headline began at y 24, inside the
// logo's box, which ends at 98). Sizes: an iPhone SE of each generation, an
// iPhone with its toolbars showing, and the tall phones that were always clear.
const PHONES = [
  [320, 568],
  [375, 667],
  [390, 664],
  [390, 844],
  [430, 932],
  [768, 600],
] as const;

for (const [width, height] of PHONES) {
  test(`at ${width}×${height} the headline starts below the logo`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const logo = page.locator('a[href="/"] > img[alt="msot logo"]').first();
    await expect(logo).toBeVisible({ timeout: 10_000 });
    await page.evaluate(() => document.fonts.ready);
    const words = page.locator(".hero-phone");
    const box = async (l: typeof logo) => (await l.boundingBox())!;
    const [mark, headline, all] = [
      await box(logo),
      await box(words.locator("p.h1")),
      await box(words),
    ];
    expect(headline.y).toBeGreaterThan(mark.y + mark.height);
    // Where there is room, the words stay where they were: 208px off the foot.
    if (height > 780) expect(Math.round(height - (all.y + all.height))).toBe(208);
    // The box around them reaches past the last word, so the next section can't cover it.
    const hero = await box(page.locator(".hero"));
    // The hero grows past the screen only when the words can't fit in it.
    if (height > 620) expect(hero.height).toBe(height);
    expect(hero.y + hero.height - (all.y + all.height)).toBeGreaterThanOrEqual(48);
  });
}

test("the desktop hero still fills the screen exactly", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  expect((await page.locator(".hero").boundingBox())!.height).toBe(800);
});
