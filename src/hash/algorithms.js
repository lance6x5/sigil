/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The hash functions Sigil offers, in the order the menus show them.

/** @typedef {"sha256" | "sha384" | "sha512" | "sha1" | "md5"} AlgorithmId */

/**
 * @typedef {object} Algorithm
 * @property {AlgorithmId} id
 * @property {string} label
 * @property {number} hexLength Characters in a hex digest.
 * @property {boolean} legacy Broken for security; shown with a warning.
 * @property {string | null} subtle Name for crypto.subtle.digest, or null when only JavaScript computes it.
 */

/** @type {readonly Algorithm[]} */
export const ALGORITHMS = Object.freeze([
  { id: "sha256", label: "SHA-256", hexLength: 64, legacy: false, subtle: "SHA-256" },
  { id: "sha384", label: "SHA-384", hexLength: 96, legacy: false, subtle: "SHA-384" },
  { id: "sha512", label: "SHA-512", hexLength: 128, legacy: false, subtle: "SHA-512" },
  { id: "sha1", label: "SHA-1 (legacy)", hexLength: 40, legacy: true, subtle: null },
  { id: "md5", label: "MD5 (legacy)", hexLength: 32, legacy: true, subtle: null },
]);

export const DEFAULT_ALGORITHM = /** @type {AlgorithmId} */ ("sha256");

export const LEGACY_NOTE =
  "MD5 and SHA-1 are legacy. Anyone can build a different file with the same value, so use them only to match an existing value, never to prove a file is genuine.";

/**
 * @param {unknown} value
 * @returns {value is AlgorithmId}
 */
export function isAlgorithmId(value) {
  return ALGORITHMS.some((a) => a.id === value);
}

/**
 * @param {string} id
 * @returns {Algorithm}
 */
export function algorithmById(id) {
  const found = ALGORITHMS.find((a) => a.id === id);
  if (!found) throw new Error(`Unknown hash algorithm: ${id}`);
  return found;
}

/**
 * The algorithm whose digest has this many hex characters, if any.
 * @param {number} length
 * @returns {Algorithm | undefined}
 */
export function algorithmForHexLength(length) {
  return ALGORITHMS.find((a) => a.hexLength === length);
}
