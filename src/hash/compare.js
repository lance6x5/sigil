/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Comparing a computed hash with an expected value someone pasted in.
import { algorithmForHexLength } from "./algorithms.js";

/**
 * @typedef {object} Difference
 * @property {number} index 0-based position.
 * @property {string} expected Character expected there, or "" past the end.
 * @property {string} actual Character computed there, or "" past the end.
 */

/**
 * @typedef {object} Comparison
 * @property {"empty" | "match" | "mismatch"} status
 * @property {string} expected Normalized expected value.
 * @property {string} actual Normalized computed value.
 * @property {Difference[]} differences
 * @property {string | null} hint A short note when the lengths point to another algorithm.
 */

/**
 * Case and whitespace don't matter: "BA78 16BF" and "ba7816bf" are the same.
 * @param {string} value
 * @returns {string}
 */
export function normalizeHash(value) {
  return value.replace(/\s+/g, "").toLowerCase();
}

/**
 * @param {string} actual The computed hash.
 * @param {string} expectedInput What the user pasted.
 * @returns {Comparison}
 */
export function compareHashes(actual, expectedInput) {
  const computed = normalizeHash(actual);
  const expected = normalizeHash(expectedInput);
  if (expected === "") return { status: "empty", expected, actual: computed, differences: [], hint: null };

  /** @type {Difference[]} */
  const differences = [];
  const length = Math.max(computed.length, expected.length);
  for (let i = 0; i < length; i++) {
    const a = computed[i] ?? "";
    const e = expected[i] ?? "";
    if (a !== e) differences.push({ index: i, expected: e, actual: a });
  }

  /** @type {string | null} */
  let hint = null;
  if (expected.length !== computed.length) {
    const other = algorithmForHexLength(expected.length);
    hint = other
      ? `That looks like a ${other.label.replace(" (legacy)", "")} value. Check that the same algorithm is selected.`
      : `The expected value has ${expected.length} characters; the computed hash has ${computed.length}.`;
  }
  return { status: differences.length === 0 ? "match" : "mismatch", expected, actual: computed, differences, hint };
}

/**
 * How a comparison result is recorded in the history.
 * @param {"empty" | "match" | "mismatch"} status
 * @returns {"match" | "mismatch" | null}
 */
export function verdictFor(status) {
  return status === "match" ? "match" : status === "mismatch" ? "mismatch" : null;
}
