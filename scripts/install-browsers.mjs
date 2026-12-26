// Installs the browsers the smoke suite runs: Chromium, then WebKit with the
// system packages it needs (about 118 MB from apt).
//
// Why not `playwright install --with-deps chromium webkit`: on 2026-12-26 a
// GitHub runner fetched those packages from azure.archive.ubuntu.com at 69 kB/s
// and CI sat in the install for 28 minutes; another runner took 2 seconds on the
// same commit. So that mirror is dropped first, as reddoor-maintenance's own CI
// does, and each try has a time limit. If every try fails, so does this: the
// WebKit checks are never skipped.
import { spawnSync } from "node:child_process";

const TRIES_MS = [120_000, 300_000, 300_000];

/** @param {string} command @param {string[]} args @param {number} [timeout] */
const run = (command, args, timeout) =>
  spawnSync(command, args, { stdio: "inherit", timeout, killSignal: "SIGKILL" }).status === 0;

const install = (/** @type {string[]} */ args, /** @type {number} */ timeout) =>
  run("playwright", ["install", ...args], timeout);

// The system packages only on a CI runner, which starts without them and has
// sudo. Elsewhere, Playwright says what is missing and how to install it.
const onRunner = Boolean(process.env.CI) && process.platform === "linux";
const webkit = onRunner ? ["--with-deps", "webkit"] : ["webkit"];

if (onRunner)
  run("sudo", ["sed", "-i", "/azure\\.archive\\.ubuntu\\.com/d", "/etc/apt/apt-mirrors.txt"]);

if (!install(["chromium"], 300_000)) process.exit(1);

for (const [i, timeout] of TRIES_MS.entries()) {
  if (install(webkit, timeout)) process.exit(0);
  console.log(
    `WebKit install, try ${i + 1} of ${TRIES_MS.length}, failed or passed ${timeout / 1000}s`,
  );
  if (!onRunner) break;
  // The killed install leaves apt running, and it holds the lock.
  run("sudo", ["pkill", "-KILL", "-x", "apt-get"]);
  run("sudo", ["dpkg", "--configure", "-a"]);
}
process.exit(1);
