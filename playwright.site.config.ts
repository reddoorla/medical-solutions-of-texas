import { execFileSync } from "node:child_process";
import { devices, type PlaywrightTestConfig } from "@playwright/test";
import shared from "./playwright.config";

// What this site adds to the fleet's shared config, used by `test:smoke`. It has its
// own file because maintenance's `sync-configs` owns playwright.config.ts and
// writes the shared version over any edit there.
const base = shared as PlaywrightTestConfig & { webServer: { env?: Record<string, string> } };

// The contact form's submissions go to a local server the form spec runs
// (tests/smoke/contact-form-e2e.spec.ts), never to the real ingest, whatever
// the shell or CI has in FORMS_INGEST_URL. The port is picked once and put in
// the environment, because every worker loads this file again.
process.env.MSOT_INGEST_PORT ??= execFileSync(
  process.execPath,
  [
    "-e",
    'const s=require("node:net").createServer();s.listen(0,"127.0.0.1",()=>{const{port}=s.address();s.close(()=>console.log(port))})',
  ],
  { encoding: "utf8" },
).trim();

export default {
  ...base,
  projects: [
    ...(base.projects ?? []),
    // Two things that were only ever in doubt on Safari, not the whole suite: the
    // sideways scroll the operator reported on 2026-10-28 (#103), and whether a
    // mouse move reports any movement, which Tag Manager's loader needs (#144).
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
      testMatch: /(mobile-overflow|tag-manager)\.spec\.ts$/,
      grep: /has no horizontal overflow|a mouse move loads Tag Manager/,
    },
  ],
  webServer: {
    ...base.webServer,
    env: {
      ...base.webServer.env,
      FORMS_INGEST_URL: `http://127.0.0.1:${process.env.MSOT_INGEST_PORT}/api/forms/msot`,
      FORMS_INGEST_TOKEN: "smoke-test-token",
    },
  },
} satisfies PlaywrightTestConfig;
