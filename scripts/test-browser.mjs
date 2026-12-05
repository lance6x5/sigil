/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// Browser tests without npm: launches the installed Chrome or Edge headless,
// drives it over the DevTools Protocol, and runs the suites in tests/browser/.
//   node scripts/test-browser.mjs
// Set CHROME_PATH to use a specific browser.
//
// Every app suite fails on any console error, any uncaught error, any HTTP
// error (404 included) and any request that leaves the app.
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { startServer } from "./serve.mjs";
import { Cdp, Driver, sleep } from "../tests/browser/driver.mjs";
import { runFlow } from "../tests/browser/flow.e2e.mjs";

const TIMEOUT_MS = 90_000;

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  const found = candidates.find((p) => fs.existsSync(/** @type {string} */ (p)));
  if (!found) throw new Error("No Chrome or Edge found. Set CHROME_PATH.");
  return /** @type {string} */ (found);
}

/** @param {Buffer | Uint8Array} bytes */
const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");

async function main() {
  // Test files live in a throwaway folder outside the project.
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "sigil-test-files-"));
  const hello = path.join(work, "hello.txt");
  fs.writeFileSync(hello, "hello");
  const big = path.join(work, "big.bin");
  const bigBytes = crypto.randomBytes(9 * 1024 * 1024);
  fs.writeFileSync(big, bigBytes);
  const ctx = {
    hello,
    big,
    expect: { hello: sha256(Buffer.from("hello")), big: sha256(bigBytes) },
  };

  // Served at the root and under /sigil/, like GitHub Pages.
  const server = await startServer({ port: 0, base: "/sigil/" });
  const port = /** @type {import("node:net").AddressInfo} */ (server.address()).port;
  const base = `http://127.0.0.1:${port}`;

  // A throwaway browser profile outside the project, removed afterwards.
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "sigil-test-profile-"));
  const browserPath = findBrowser();
  const browser = spawn(
    browserPath,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-sync",
      "--disable-background-networking",
      "--disable-component-update",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );

  const wsUrl = await new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(new Error("Browser didn't start")), TIMEOUT_MS);
    browser.stderr.on("data", (d) => {
      buf += d;
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    browser.once("exit", (code) => reject(new Error(`Browser exited (${code})`)));
  });
  const debugPort = new URL(wsUrl).port;

  let failed = 0;
  let passed = 0;
  /** Anything the page did wrong since the last reset. @type {string[]} */
  let problems = [];
  /** Requests may only go to the app itself. @param {string} url */
  const allowed = (url) => url.startsWith(`${base}/`) || url.startsWith("data:") || url.startsWith("blob:");

  try {
    const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
    const page = targets.find((/** @type {any} */ t) => t.type === "page");
    const cdp = await Cdp.connect(page.webSocketDebuggerUrl);
    for (const domain of ["Runtime", "Page", "Network", "Log"]) await cdp.send(`${domain}.enable`);
    const driver = new Driver(cdp);

    cdp.listeners.push((/** @type {any} */ msg) => {
      const p = msg.params;
      if (msg.method === "Runtime.exceptionThrown") {
        problems.push(`uncaught error: ${p.exceptionDetails.exception?.description ?? p.exceptionDetails.text}`);
      } else if (msg.method === "Runtime.consoleAPICalled" && p.type === "error") {
        problems.push(`console error: ${p.args.map((/** @type {any} */ a) => a.value ?? a.description).join(" ")}`);
      } else if (msg.method === "Log.entryAdded" && p.entry.level === "error") {
        problems.push(`browser error: ${p.entry.text}${p.entry.url ? ` ${p.entry.url}` : ""}`);
      } else if (msg.method === "Network.requestWillBeSent" && !allowed(p.request.url)) {
        problems.push(`request outside the app: ${p.request.url}`);
      } else if (msg.method === "Network.responseReceived" && p.response.status >= 400) {
        problems.push(`HTTP ${p.response.status}: ${p.response.url}`);
      }
    });

    /** @param {string} url @param {string} expression */
    async function openPage(url, expression) {
      await cdp.send("Page.navigate", { url });
      const deadline = Date.now() + TIMEOUT_MS;
      while (!(await cdp.evaluate(`document.readyState === "complete" && location.href === ${JSON.stringify(url)} && (${expression})`).catch(() => false))) {
        if (Date.now() > deadline) throw new Error(`didn't load ${url}`);
        await sleep(100);
      }
    }

    /**
     * @param {string} name
     * @param {() => Promise<{ name: string, ok: boolean, detail?: string }[]>} body
     */
    async function suite(name, body) {
      problems = [];
      console.log(`\n${name}`);
      /** @type {{ name: string, ok: boolean, detail?: string }[]} */
      let results;
      try {
        results = await body();
      } catch (err) {
        results = [{ name: "suite ran to the end", ok: false, detail: err instanceof Error ? err.message : String(err) }];
      }
      results.push({
        name: "no console errors, HTTP errors or outside requests",
        ok: problems.length === 0,
        detail: problems.slice(0, 4).join("; ") || undefined,
      });
      for (const r of results) {
        console.log(`  ${r.ok ? "ok  " : "FAIL"} ${r.name}${r.detail ? ` (${r.detail})` : ""}`);
        r.ok ? passed++ : failed++;
      }
    }

    await suite("hash functions agree with the browser's own SubtleCrypto", async () => {
      await openPage(`${base}/tests/browser/hash.html`, "true");
      await driver.waitFor("Array.isArray(window.__testResults)", "the hash checks to finish", TIMEOUT_MS);
      /** @type {{ name: string, ok: boolean, detail?: string }[]} */
      const results = await cdp.evaluate("window.__testResults");
      return results;
    });

    for (const root of [
      { name: "the app, served at the root", prefix: "/" },
      { name: "the app, served under /sigil/", prefix: "/sigil/" },
    ]) {
      await suite(`main flow: ${root.name}`, async () => {
        // Each run starts with empty storage, so its counts are its own.
        await cdp.evaluate("localStorage.clear()");
        await openPage(`${base}${root.prefix}index.html`, `document.documentElement.dataset.ready === "1"`);
        return runFlow(driver, ctx);
      });
    }

    // Last, because it stops the server: the app must open from its cache alone.
    await suite("offline after the first visit", async () => {
      await openPage(`${base}/index.html`, `document.documentElement.dataset.ready === "1"`);
      await driver.waitFor(`!!navigator.serviceWorker.controller`, "the service worker to take control of the page", 20_000);
      const results = [{ name: "the service worker controls the page", ok: true }];
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      const down = await fetch(`${base}/index.html`).then(() => false, () => true);
      results.push({ name: "the local server is stopped", ok: down });
      await cdp.send("Page.navigate", { url: `${base}/index.html` });
      await driver.waitFor(`document.documentElement.dataset.ready === "1"`, "the app to open offline", 20_000);
      await driver.waitFor(`document.getElementById("panel-files") && !document.getElementById("panel-files").hidden`, "the Files panel offline");
      results.push({ name: "the app opens and shows its Files tab offline", ok: true });
      return results;
    });

    cdp.close();
  } finally {
    const exited = new Promise((r) => browser.once("exit", r));
    browser.kill();
    if (server.listening) server.close();
    await Promise.race([exited, sleep(5000)]);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    fs.rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exitCode = failed ? 1 : 0;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
