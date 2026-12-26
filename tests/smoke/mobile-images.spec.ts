import { test, expect, type Page } from "@playwright/test";
import { emptyCookies } from "./empty";

// Pin the code's wording whatever is published in Prismic (./empty).
test.beforeEach(({ context, baseURL }) => emptyCookies(context, baseURL));

// A phone gets the mobile art, a desktop the desktop art. Until 2026-10-28 each
// image's `src` was a JS ternary on `viewportWidth`, which starts at 1920 on the
// server, so the prerendered HTML always carried the desktop file; Svelte 5's
// hydration keeps a server-rendered attribute that differs from the client's,
// and the width never changed again without a resize, so every phone kept the
// desktop file. `<picture>` lets the browser choose before any JS runs.
//
// Each image is told apart by the file `currentSrc` names where the URL carries
// one (the Prismic layers and the SVGs, dev and build alike), and always by the natural aspect ratio
// of what loaded: imagetools' dev URLs are `/@imagetools/<hash>`, with no name.
type Art = { file?: RegExp; aspect: number };
// `from`: the first width that gets the desktop art.
type Image = { path: string; selector: string; from: number; desktop: Art; mobile: Art };

// The timelines' back layers, text-free artwork in Prismic's media library
// (their words are live text since 11-05; the file names carry the picture).
const timeline = (n: number): Image => ({
  path: "/",
  selector: `[data-testid="timeline-${n}"] img.back`,
  from: 769,
  desktop: { file: new RegExp(`_msot-home-timeline${n}-back-textfree`), aspect: 1440 / 650 },
  mobile: { file: new RegExp(`_msot-home-timeline${n}_mobile-back-textfree`), aspect: 359 / 650 },
});

const IMAGES: Image[] = [
  timeline(1),
  timeline(2),
  timeline(3),
  {
    path: "/",
    selector: 'section:has(.h1:text-is("let’s get started")) img >> nth=0',
    from: 1024,
    desktop: { aspect: 6869 / 3784 },
    mobile: { aspect: 3564 / 2752 },
  },
];

async function loaded(page: Page, selector: string) {
  const img = page.locator(selector);
  // The timelines are `loading="lazy"`: a browser picks no source until the
  // image nears the viewport, and `currentSrc` reads "" until then.
  await img.scrollIntoViewIfNeeded();
  await expect
    // The timeline SVGs are 0.3-1.5MB, and a dev server under parallel load
    // took up to 5.5s for one; the default 5s poll flaked.
    .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), {
      timeout: 20_000,
    })
    .toBe(true);
  return img.evaluate((el: HTMLImageElement) => ({
    src: el.currentSrc,
    aspect: el.naturalWidth / el.naturalHeight,
  }));
}

// A phone, a desktop, and each side of the two breakpoints (#107).
for (const width of [390, 768, 769, 1023, 1024, 1440]) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 844 } });

    for (const path of new Set(IMAGES.map((i) => i.path))) {
      test(`${path} serves each image's art for the width`, async ({ page }) => {
        await page.goto(path, { waitUntil: "load" });
        for (const image of IMAGES.filter((i) => i.path === path)) {
          const { src, aspect } = await loaded(page, image.selector);
          const want = width >= image.from ? image.desktop : image.mobile;
          if (want.file) expect(src, image.selector).toMatch(want.file);
          expect(aspect, `${image.selector} (${src})`).toBeCloseTo(want.aspect, 2);
        }
      });
    }
  });
}
