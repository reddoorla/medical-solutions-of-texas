import { test, expect } from "@playwright/test";
import { emptyCookies } from "./empty";

// Pin the code's wording whatever is published in Prismic (./empty).
test.beforeEach(({ context, baseURL }) => emptyCookies(context, baseURL));

// The © line and the privacy link (#83). From 561 to about 620px the row wrapped
// with "|" left at the end of the first line, or the link broken in two; at 320px
// the "|" dangled too. Below 768px each now takes its own line, with no "|".
for (const path of ["/", "/about"]) {
  for (const width of [320, 390, 561, 600, 767, 768, 1280]) {
    test(`${path} at ${width}px: no dangling separator, and the link in one piece`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const link = page.getByTestId("footer-privacy-link");
      const row = await link.evaluate((a) => {
        const p = a.parentElement!;
        const words = document.createRange();
        words.setStart(p, 0);
        words.setEndBefore(a);
        const drawn = [...words.getClientRects()].filter((r) => r.width > 0);
        return {
          text: p.innerText.replace(/\s+/g, " ").trim(),
          linkLines: a.getClientRects().length,
          link: a.getBoundingClientRect().toJSON(),
          left: p.getBoundingClientRect().left,
          bottom: Math.max(...drawn.map((r) => r.bottom)),
        };
      });
      expect(row.linkLines).toBe(1);
      if (width < 768) {
        expect(row.text).toMatch(/Medical Solutions of Texas Privacy Policy$/);
        expect(row.link.left).toBeCloseTo(row.left, 0);
        expect(row.link.top).toBeGreaterThanOrEqual(row.bottom - 1);
      } else {
        expect(row.text).toMatch(/Medical Solutions of Texas \| Privacy Policy$/);
        expect(row.link.bottom).toBeCloseTo(row.bottom, 0);
      }
    });
  }
}
