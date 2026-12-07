import { test, expect } from "@playwright/test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { CODE_BUILT_UIDS } from "../../src/lib/code-routes.js";
import { empty, SINGLETONS } from "./empty";

// The old Capabilities Statement PDF is down (Reddoor's 12-03 update to MSOT
// said so; it still showed DUNS and "DoD Logistics"). No page links it, no
// copy of it ships, and its URL 301s to /capabilities so an old bookmark lands
// on the same facts as text. The restyled PDF and its Download button are a
// separate item and are not built here.

const OLD = "/pdfs/MSOT_Capabilities.pdf";
const NAME = /MSOT_Capabilities/i;

// Every page a visitor can reach: the code-built routes, plus whatever the
// sitemap lists (Prismic's `[uid]` pages).
async function pages(request: import("@playwright/test").APIRequestContext) {
  const paths = new Set(CODE_BUILT_UIDS.map((uid) => (uid === "home" ? "/" : `/${uid}`)));
  const xml = await (await request.get("/sitemap.xml")).text();
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) paths.add(new URL(m[1]).pathname);
  return [...paths];
}

for (const [label, headers] of [
  ["the code's wording", empty(...SINGLETONS)],
  ["published Prismic", {}],
] as const) {
  test(`no page links the old Capabilities PDF (${label})`, async ({ request }) => {
    const list = await pages(request);
    // Not vacuous: Home, which carried the link, and /capabilities are checked.
    expect(list).toEqual(expect.arrayContaining(["/", "/capabilities", "/resources"]));
    for (const path of list) {
      const res = await request.get(path, { headers });
      expect(res.status(), path).toBe(200);
      expect(await res.text(), path).not.toMatch(NAME);
    }
  });
}

test("Home's Contact button stands alone where the two buttons were", async ({ request }) => {
  const html = await (await request.get("/", { headers: empty(...SINGLETONS) })).text();
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ");
  expect(text).not.toMatch(/Capabilities Statement/i);
  expect([...html.matchAll(/href="([^"]*\.pdf)"/gi)].map((m) => m[1])).toEqual([]);
  expect(html).toMatch(/href="\/contact"[^>]*>[\s\S]*?Contact/);
});

test("no copy of the old PDF ships in static/", () => {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (NAME.test(name)) found.push(p);
    }
  };
  walk("static");
  expect(found).toEqual([]);
});

test("the old PDF's URL no longer serves the PDF", async ({ request }) => {
  const res = await request.get(OLD, { maxRedirects: 0 });
  expect(res.status()).not.toBe(200);
  expect(res.headers()["content-type"] ?? "").not.toMatch(/pdf/);
});

// Netlify serves the redirect; `vite dev` cannot, so the rule itself is pinned
// here and checked live on the deploy preview.
test("netlify.toml 301s the old PDF's URL to /capabilities, forced", () => {
  expect(existsSync("netlify.toml")).toBe(true);
  const blocks = readFileSync("netlify.toml", "utf8")
    .split(/^\s*\[\[redirects\]\]\s*$/m)
    .slice(1)
    .map((b) => b.split(/^\s*\[/m)[0]);
  const field = (b: string, k: string) =>
    b.match(new RegExp(`^\\s*${k}\\s*=\\s*(.+?)\\s*$`, "m"))?.[1];
  const rule = blocks.find((b) => field(b, "from") === `"${OLD}"`);
  expect(rule, `a [[redirects]] block from ${OLD}`).toBeDefined();
  expect(field(rule!, "to")).toBe('"/capabilities"');
  expect(field(rule!, "status")).toBe("301");
  expect(field(rule!, "force")).toBe("true");
});
