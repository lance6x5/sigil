/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Reads the palette from styles.css and checks the text and control colours
// meet WCAG 2.2 AA: 4.5:1 for text, 3:1 for focus rings and control edges.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const css = fs.readFileSync(path.join(ROOT, "src/ui/styles.css"), "utf8");

/**
 * The custom properties declared inside the first block that starts with `selector`.
 * @param {string} selector
 * @returns {Record<string, string>}
 */
function palette(selector) {
  const start = css.indexOf(`${selector} {`);
  assert.notEqual(start, -1, `no block for ${selector}`);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  /** @type {Record<string, string>} */
  const vars = {};
  for (const m of body.matchAll(/--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6});/g)) vars[m[1]] = m[2];
  return vars;
}

/** @param {string} hex */
function luminance(hex) {
  const channels = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/** @param {string} a @param {string} b */
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const light = palette(":root");
const dark = palette(':root[data-theme="dark"]');

/** Text pairs: [foreground, background]. */
const TEXT_PAIRS = [
  ["ink", "bg"],
  ["ink", "surface"],
  ["ink", "surface-2"],
  ["ink", "accent-soft"],
  ["muted", "bg"],
  ["muted", "surface"],
  ["muted", "surface-2"],
  ["accent-ink", "accent"],
  ["ok", "surface"],
  ["ok", "ok-soft"],
  ["bad", "surface"],
  ["bad", "bad-soft"],
  ["accent", "accent-soft"],
  ["bg", "ink"],
  // The printed bands on paper (the same as bg on the CRT).
  ["ink", "band"],
  ["muted", "band"],
  ["ok", "band"],
  ["bad", "band"],
  // Status cells in inverse video: OK, MISMATCH and differing characters.
  ["accent-ink", "ok"],
  ["bad-ink", "bad"],
  ["ink", "bad-soft"],
];

/** Non-text pairs that must still read at 3:1: focus rings and control edges. */
const UI_PAIRS = [
  ["focus", "surface"],
  ["focus", "bg"],
  ["field", "surface"],
  ["field", "bg"],
  ["field", "band"],
  ["ok", "surface"],
  // Lit cells against unlit ones in the progress and tally meters.
  ["ink", "line"],
  ["ok", "line"],
];

for (const [name, vars] of [
  ["light", light],
  ["dark", dark],
]) {
  test(`${name} theme: text meets 4.5:1`, () => {
    for (const [fg, bg] of TEXT_PAIRS) {
      const ratio = contrast(vars[fg], vars[bg]);
      assert.ok(ratio >= 4.5, `${fg} on ${bg} is ${ratio.toFixed(2)}:1`);
    }
  });
  test(`${name} theme: focus rings and control edges meet 3:1`, () => {
    for (const [fg, bg] of UI_PAIRS) {
      const ratio = contrast(vars[fg], vars[bg]);
      assert.ok(ratio >= 3, `${fg} on ${bg} is ${ratio.toFixed(2)}:1`);
    }
  });
}

test("the dark palette is declared once for the saved choice and once for the device setting", () => {
  const mediaStart = css.indexOf("@media (prefers-color-scheme: dark)");
  const mediaBlock = css.slice(mediaStart, css.indexOf("\n}\n", mediaStart));
  for (const [key, value] of Object.entries(dark)) {
    assert.ok(mediaBlock.includes(`--${key}: ${value};`), `device-dark ${key} differs from saved-dark`);
  }
});
