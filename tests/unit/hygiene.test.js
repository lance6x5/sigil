/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Project rules that are easy to break by accident: the header on every
// first-party file, matching versions, the offline file list, relative URLs,
// and no outside requests from the code.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (/** @type {string} */ rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const pkg = JSON.parse(read("package.json"));

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`],
  );
}

const HEADER = "Sigil · © 2026 Silverlight DevTech. All rights reserved.";
const firstParty = [
  ...walk("src").filter((f) => /\.(js|css)$/.test(f)),
  ...walk("tests").filter((f) => /\.(js|mjs|html|css)$/.test(f) && !f.includes("/fixtures/")),
  ...walk("scripts").filter((f) => /\.(m?js|ps1)$/.test(f)),
  "sw.js",
  "index.html",
  "start.cmd",
  "start.command",
];

test("every first-party source file carries the copyright header near the top", () => {
  for (const file of firstParty) {
    const head = read(file).split(/\r?\n/).slice(0, 2).join("\n");
    assert.ok(head.includes(HEADER), `${file} is missing the header`);
  }
});

test("the version in package.json, sw.js and src/app/version.js agree", () => {
  const sw = read("sw.js");
  const swVersion = /const VERSION = "([^"]+)";/.exec(sw)?.[1];
  const appVersion = /export const VERSION = "([^"]+)";/.exec(read("src/app/version.js"))?.[1];
  assert.equal(swVersion, pkg.version);
  assert.equal(appVersion, pkg.version);
});

test("CHANGELOG.md starts with the title, and its newest entry is the package version", () => {
  const changelog = read("CHANGELOG.md");
  assert.ok(changelog.startsWith("# Changelog\n\n## "), "starts with the title and then a release");
  const newest = /^## (\S+)/m.exec(changelog)?.[1];
  assert.equal(newest, pkg.version);
});

test("the offline cache lists every app file and nothing that doesn't exist", () => {
  const sw = read("sw.js");
  const block = sw.slice(sw.indexOf("// PRECACHE-START"), sw.indexOf("// PRECACHE-END"));
  const listed = new Set([...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]));
  const needed = [
    ...walk("src").filter((f) => /\.(js|css)$/.test(f)),
    ...walk("icons"),
    "index.html",
    "manifest.webmanifest",
  ].map((f) => f.replace(/^\.\//, ""));
  for (const f of needed) assert.ok(listed.has(f), `missing from PRECACHE: ${f}`);
  for (const f of listed) {
    if (f === "./") continue;
    assert.ok(fs.existsSync(path.join(ROOT, f)), `listed but missing: ${f}`);
  }
});

test("URLs in the page, manifest and service worker are relative (they work under a sub-path)", () => {
  for (const file of ["index.html", "manifest.webmanifest", "sw.js"]) {
    const text = read(file);
    assert.doesNotMatch(text, /(href|src)="\//, `${file} has a root-relative attribute`);
    assert.doesNotMatch(text, /"(start_url|scope|src)":\s*"\//, `${file} has a root-relative manifest URL`);
  }
  assert.match(read("sw.js"), /new URL\(path, scope\)/);
  assert.equal(pkg.dependencies, undefined, "no npm dependencies");
});

test("the code makes no requests beyond the app, and never writes HTML from strings", () => {
  const code = walk("src")
    .filter((f) => f.endsWith(".js"))
    .map((f) => ({ f, text: read(f) }));
  for (const { f, text } of code) {
    assert.doesNotMatch(text, /\bfetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/, `${f} makes a request`);
    assert.doesNotMatch(text.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, ""), /https?:\/\//, `${f} names an outside address`);
    assert.doesNotMatch(text, /innerHTML|outerHTML|insertAdjacentHTML|\beval\(|new Function\(/, `${f} writes markup from strings`);
  }
});

test("no inline style attributes: the page's CSP is strict", () => {
  for (const file of ["index.html", ...walk("src").filter((f) => f.endsWith(".js"))]) {
    assert.doesNotMatch(read(file), /\bstyle=["']|setAttribute\(["']style["']/, `${file} sets an inline style`);
  }
});
