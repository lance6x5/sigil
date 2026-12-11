/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The "expected hash" box under a result. It says whether the two match and,
// when they don't, shows the two hashes one character per cell with every
// differing position marked.
import { compareHashes } from "../hash/compare.js";
import { h } from "./dom.js";
import { markIcon } from "./icons.js";

/** @typedef {import("../hash/compare.js").Comparison} Comparison */

let fieldCount = 0;

/**
 * The two hashes side by side, with the differing positions marked.
 * @param {Comparison} r
 * @returns {HTMLElement}
 */
export function diffStrip(r) {
  const differing = new Set(r.differences.map((d) => d.index));
  const length = Math.max(r.actual.length, r.expected.length);
  /** @param {string} label @param {string} text */
  const row = (label, text) => {
    const cells = [];
    for (let i = 0; i < length; i++) {
      const bad = differing.has(i);
      cells.push(h("span", { class: bad ? "cell cell-bad" : "cell", text: text[i] ?? "·" }));
    }
    return h("div", { class: "diff-row" }, h("span", { class: "row-label", text: label }), h("span", { class: "cells mono" }, ...cells));
  };
  const positions = r.differences.slice(0, 12).map((d) => String(d.index + 1));
  const more = r.differences.length > 12 ? ` and ${r.differences.length - 12} more` : "";
  const plural = r.differences.length === 1 ? "" : "s";
  return h(
    "div",
    { class: "diff" },
    h("p", { class: "diff-summary", text: `Differs at position${plural} ${positions.join(", ")}${more}.` }),
    row("Computed", r.actual),
    row("Expected", r.expected),
  );
}

/**
 * @param {{ onResult?: (r: Comparison) => void }} [options]
 */
export function createCompareField(options = {}) {
  const id = `expected-${++fieldCount}`;
  const input = /** @type {HTMLInputElement} */ (h("input", {
    id,
    type: "text",
    class: "input mono",
    autocomplete: "off",
    spellcheck: "false",
    placeholder: "Paste an expected hash",
    "aria-describedby": `${id}-verdict`,
  }));
  const verdict = h("div", { id: `${id}-verdict`, class: "verdict", role: "status" });
  const diff = h("div", { class: "diff-wrap" });
  const element = h(
    "div",
    { class: "compare" },
    h("label", { class: "field-label", for: id, text: "Expected hash (optional)" }),
    input,
    verdict,
    diff,
  );
  /** @type {string | null} */
  let actual = null;

  function render() {
    verdict.replaceChildren();
    diff.replaceChildren();
    if (actual === null) return;
    const r = compareHashes(actual, input.value);
    if (r.status === "empty") {
      verdict.append(h("p", { class: "verdict-text muted", text: "Paste the value you expect to see, and this will check it." }));
    } else if (r.status === "match") {
      verdict.append(markIcon("match"), h("p", { class: "verdict-text ok" }, h("span", { class: "tag tag-ok", text: "OK" }), " Matches the expected hash."));
    } else {
      const n = r.differences.length;
      const first = r.differences[0].index + 1;
      verdict.append(
        markIcon("mismatch"),
        h("div", {}, h("p", { class: "verdict-text bad" }, h("span", { class: "tag tag-bad", text: "MISMATCH" }), ` Does not match. ${n} character${n === 1 ? "" : "s"} differ, first at position ${first}.`),
          r.hint ? h("p", { class: "hint", text: r.hint }) : null),
      );
      diff.append(diffStrip(r));
    }
    options.onResult?.(r);
  }

  input.addEventListener("input", render);
  return {
    element,
    /** @param {string | null} hex The computed hash, or null when there isn't one yet. */
    setActual(hex) {
      actual = hex;
      render();
    },
    /** @returns {string} */
    value: () => input.value,
  };
}
