/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// One entry point for every algorithm: an incremental hasher you feed bytes to.
import { Md5 } from "./md5.js";
import { Sha1 } from "./sha1.js";
import { Sha256 } from "./sha256.js";
import { Sha384, Sha512 } from "./sha512.js";

/** @typedef {import("./algorithms.js").AlgorithmId} AlgorithmId */
/** @typedef {{ update(data: Uint8Array): unknown, digest(): Uint8Array }} Hasher */

/**
 * @param {AlgorithmId} id
 * @returns {Hasher}
 */
export function createHasher(id) {
  switch (id) {
    case "md5":
      return new Md5();
    case "sha1":
      return new Sha1();
    case "sha256":
      return new Sha256();
    case "sha384":
      return new Sha384();
    case "sha512":
      return new Sha512();
  }
}

/**
 * @param {Uint8Array} bytes
 * @returns {string} Lowercase hex.
 */
export function toHex(bytes) {
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}
