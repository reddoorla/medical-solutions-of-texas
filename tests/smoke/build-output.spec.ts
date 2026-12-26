import { test, expect } from "@playwright/test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// What `vite build` writes, which the dev-server specs can't see. CI builds
// before the suite; locally these skip when there is no build.
const output = ".svelte-kit/output";
const built = existsSync(join(output, "server")) && existsSync(join(output, "prerendered"));
const files = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, encoding: "utf8" }).map((f) => f.replaceAll("\\", "/"));

test.describe("the production build", () => {
  test.skip(!built && !process.env.CI, "no production build to inspect");
  test.beforeEach(() => expect(built, "CI must build before the smoke suite").toBe(true));

  test("prerenders every page but Contact, and no preview route (#165)", () => {
    const pages = files(join(output, "prerendered/pages")).filter((f) => f.endsWith(".html"));
    expect(pages).toEqual(
      expect.arrayContaining([
        "about.html",
        "capabilities.html",
        "index.html",
        "partners.html",
        "privacy.html",
        "process.html",
        "resources.html",
      ]),
    );
    // Contact has a form action, and a preview is a draft: both are rendered per request.
    expect(pages.filter((f) => /^(contact|preview)\b/.test(f))).toEqual([]);
  });

  test("ships none of the smoke tests' fixtures (#160)", () => {
    const server = files(join(output, "server")).filter((f) => f.endsWith(".js"));
    expect(server.length).toBeGreaterThan(20);
    // /dev/a11y-fixtures is a route, with its own guard (src/routes/dev).
    expect(server.filter((f) => /fixture/i.test(f) && !f.includes("/dev/"))).toEqual([]);
    const carrying = server.filter((f) =>
      /FIXTUREUEI01|Fixture \$\{|Fixture slice heading/.test(
        readFileSync(join(output, "server", f), "utf8"),
      ),
    );
    expect(carrying).toEqual([]);
  });

  test("makes no class rule from words in the models, docs or tests (#165)", () => {
    const assets = join(output, "client/_app/immutable/assets");
    const css = files(assets)
      .filter((f) => f.endsWith(".css"))
      .map((f) => readFileSync(join(assets, f), "utf8"))
      .join("\n");
    expect(css).toMatch(/\.not-italic\{/);
    expect(css).not.toMatch(/\.(?:italic|list-item)\{/);
  });
});
