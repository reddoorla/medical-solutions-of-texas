import { test, expect } from "@playwright/test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { externalHosts, maskComments } from "./source";
import { PRIVACY_SERVICES, type PrivacyService } from "../../src/lib/privacy/policy";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "dev" ? [] : sourceFiles(path);
    return /\.(svelte|ts|js|html|css)$/.test(name) ? [path] : [];
  });
}

const sources = sourceFiles("src")
  .filter(
    (p) =>
      // The fixtures are served by `vite dev` alone (tests/smoke/build-output.spec.ts).
      !p.includes("fixture") &&
      // Nor the policy's own words, which name every service.
      !p.includes(join("src", "lib", "privacy")),
  )
  .map((path) => maskComments(readFileSync(path, "utf8")));
const loads = (pattern: RegExp) => sources.some((s) => pattern.test(s));
const svelteConfig = maskComments(readFileSync("sveltekit.config.js", "utf8"));

const DETECTORS: Record<PrivacyService | "googleFonts" | "youtube", () => boolean> = {
  forms: () => sources.some((s) => /\bcreateIngest(Action|Endpoint)\s*\(/.test(s)),
  turnstile: () => loads(/https:\/\/challenges\.cloudflare\.com\/turnstile\//),
  ga4: () => sources.some((s) => /googletagmanager\.com\/gtag\/js|\binitAnalytics\s*\(/.test(s)),
  gtm: () => loads(/googletagmanager\.com\/gtm\.js/),
  // The LinkedIn Insight Tag is never in the site's code: MSOT Marketing's
  // Tag Manager container fires it. So the loader called with the container's
  // ID is what loads it (not the ID in a comment).
  linkedin: () => loads(/"GTM-T4RZ2F54"\)/),
  adobeFonts: () => loads(/https:\/\/use\.typekit\.net\//),
  vimeo: () => loads(/https:\/\/player\.vimeo\.com\//),
  netlify: () =>
    /^import adapter from "@sveltejs\/adapter-netlify";/m.test(svelteConfig) &&
    /\badapter: adapter\(/.test(svelteConfig),
  googleFonts: () => loads(/\/\/fonts\.googleapis\.com\//),
  youtube: () => sources.some((s) => /youtube(-nocookie)?\.com/.test(s)),
};

test("the policy names exactly the services the site's code loads", () => {
  const loaded = Object.entries(DETECTORS)
    .filter(([, detect]) => detect())
    .map(([service]) => service)
    .sort();
  expect(loaded).toEqual([...PRIVACY_SERVICES].sort());
});

// The detectors know eight services by name. A ninth would pass them, so every
// other site the code names is listed here, with what it is: adding one that
// receives a visitor's data means a line in the policy too.
const KNOWN_HOSTS = [
  // Services the policy names (the detectors above).
  "challenges.cloudflare.com",
  "player.vimeo.com",
  "use.typekit.net",
  "www.googletagmanager.com",
  // The site itself, and Prismic, which holds its content and images.
  "images.prismic.io",
  "medicalsolutionsoftx.com",
  "prismic.io",
  // Only linked to, or named in structured data: nothing loads from them.
  "schema.org",
  "tools.google.com",
  "www.gsaelibrary.gsa.gov",
  "www.linkedin.com",
  "www.sitemaps.org",
];

test("the site's code names no site that isn't listed", () => {
  const found = new Set(sources.flatMap(externalHosts));
  expect([...found].sort()).toEqual([...KNOWN_HOSTS].sort());
});

test("a service named only in a comment is not loaded, and one in a string or markup is", () => {
  for (const comment of [
    "// not https://www.youtube.com/embed",
    "/* https://www.youtube.com/embed\n */",
    "<!-- https://www.youtube.com/embed -->",
    'const a = "x"; // https://www.youtube.com/embed',
  ]) {
    expect(maskComments(comment), comment).not.toContain("youtube");
    expect(externalHosts(maskComments(comment)), comment).toEqual([]);
  }
  for (const used of [
    'const src = "https://www.youtube.com/embed";',
    "const src = `//www.youtube.com/embed`;",
    "<iframe src=https://www.youtube.com/embed></iframe>",
    "a { background: url(//www.youtube.com/embed) }",
    'const glob = "/*"; const src = "https://www.youtube.com/embed"; /* x */',
  ])
    expect(externalHosts(maskComments(used)), used).toEqual(["www.youtube.com"]);
});
