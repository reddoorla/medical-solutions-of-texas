import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import kitConfig from "../../sveltekit.config.js";
import { emptyCookies } from "./empty";

// The contact form, end to end (#92): the real form posts to the real action,
// which forwards to a server this file runs in place of the central ingest
// (playwright.site.config.ts points FORMS_INGEST_URL at it). contact-select.spec.ts
// stubs the action's answer, so an action that threw would pass there.
type Sent = { url?: string; headers: IncomingHttpHeaders; body: Record<string, unknown> };
let sent: Sent[] = [];
let answer = 200;
let ingest: Server;

test.describe("a sent form", () => {
  // One capture server on one port: these run in order, in one worker.
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    ingest = createServer((req, res) => {
      let raw = "";
      req.on("data", (chunk) => (raw += chunk));
      req.on("end", () => {
        sent.push({ url: req.url, headers: req.headers, body: JSON.parse(raw) });
        res.writeHead(answer, { "content-type": "application/json" });
        res.end(JSON.stringify(answer === 200 ? { ok: true, id: "sub_test" } : { error: "down" }));
      });
    });
    // The port was picked when the run started, and something else may hold it for a moment.
    await expect(async () => {
      await new Promise<void>((resolve, reject) => {
        ingest.once("error", reject);
        ingest.listen(Number(process.env.MSOT_INGEST_PORT), "127.0.0.1", resolve);
      });
    }).toPass({ timeout: 20_000 });
  });
  test.afterAll(() => new Promise((resolve) => ingest.close(resolve)));

  test.beforeEach(async ({ context, baseURL }) => {
    sent = [];
    answer = 200;
    await emptyCookies(context, baseURL);
  });

  async function send(page: Page, interest?: string) {
    await page.goto("/contact?utm_source=smoke", { waitUntil: "networkidle" });
    await page.locator('input[name="email"]').fill("probe@example.com");
    await page.locator('input[name="name"]').fill("Smoke Test");
    await page.locator('textarea[name="message"]').fill("End to end");
    if (interest) await page.locator('select[name="select"]').selectOption(interest);
    // The action answers a send under 800ms after the page was served as spam:
    // a success on screen, and nothing forwarded.
    await page.waitForTimeout(1000);
    await page.locator('button[type="submit"]').click();
  }

  test("a sent form reaches the ingest with every field, and the visitor is told", async ({
    page,
  }) => {
    await send(page, "Both");
    await expect(page.getByRole("status")).toContainText("your message has been sent");
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toBe("/api/forms/msot");
    expect(sent[0].headers["x-forms-token"]).toBe("smoke-test-token");
    expect(sent[0].body).toMatchObject({
      formType: "contact",
      email: "probe@example.com",
      name: "Smoke Test",
      message: "End to end",
      interest: "Both",
      sourceUrl: expect.stringMatching(/\/contact\?utm_source=smoke$/),
    });
  });

  test("an untouched interest is not in what the ingest gets", async ({ page }) => {
    await send(page);
    await expect(page.getByRole("status")).toContainText("your message has been sent");
    expect(sent).toHaveLength(1);
    expect(sent[0].body).not.toHaveProperty("interest");
  });

  test("with the ingest down, the visitor sees an error and keeps the form", async ({ page }) => {
    answer = 503;
    await send(page);
    await expect(page.locator("form").getByRole("alert")).toBeVisible();
    await expect(page.getByRole("status")).toHaveCount(0);
    expect(sent).toHaveLength(1);
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("the plain form post carries the same fields", async ({ page }) => {
      // #118: `name="select"` on an element only hydration adds would be lost here.
      await send(page, "DoW Contracts");
      await expect(page.getByRole("status")).toContainText("your message has been sent");
      expect(sent).toHaveLength(1);
      expect(sent[0].body).toMatchObject({ message: "End to end", interest: "DoW Contracts" });
    });
  });
});

test("no origin is pinned, or the form is refused everywhere but production", () => {
  // Kit's CSRF check then accepts posts from that one origin only: deploy
  // previews and netlify.app addresses answered 403 (#91). `vite dev` skips the
  // check, so only the setting can be read here.
  expect(kitConfig).not.toHaveProperty("paths.origin");
  // …and that Vite is given that configuration as it stands.
  expect(readFileSync("vite.config.ts", "utf8")).toContain("sveltekit(kitConfig)");
});

test("/health answers with statuses, and never a value", async ({ request }) => {
  const res = await request.get("/health");
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body).toEqual({
    ok: body.prismic !== "error",
    prismic: expect.stringMatching(/^(ok|error)$/),
    forms: {
      ingestUrl: true,
      ingestToken: true,
      turnstile: expect.any(Boolean),
      testMode: true,
    },
  });
});
