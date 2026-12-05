/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Feeding bytes in pieces must give the same digest as hashing them at once.
// The SHA family is also checked against SubtleCrypto, and MD5 and SHA-1
// against Node's crypto module, which is independent of this code.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createHasher, toHex } from "../../src/hash/hasher.js";

/** A small seeded generator, so a failure can be reproduced. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

/**
 * Cut `data` into pieces of random sizes.
 * @param {Uint8Array} data
 * @param {() => number} rand
 */
function splitRandomly(data, rand) {
  const pieces = [];
  let at = 0;
  while (at < data.length) {
    const n = 1 + Math.floor(rand() * 300);
    pieces.push(data.subarray(at, at + n));
    at += n;
  }
  return pieces;
}

const NODE_NAMES = { md5: "md5", sha1: "sha1", sha256: "sha256", sha384: "sha384", sha512: "sha512" };
const LENGTHS = [0, 1, 3, 55, 56, 63, 64, 65, 111, 112, 127, 128, 129, 255, 256, 1000, 4097];

for (const id of /** @type {const} */ (["md5", "sha1", "sha256", "sha384", "sha512"])) {
  test(`${id}: pieces of random sizes equal one-shot, and equal Node's digest`, () => {
    const rand = rng(7 + id.length);
    for (const length of LENGTHS) {
      const data = new Uint8Array(length).map(() => Math.floor(rand() * 256));
      const expected = createHash(NODE_NAMES[id]).update(data).digest("hex");

      const whole = createHasher(id);
      whole.update(data);
      assert.equal(toHex(whole.digest()), expected, `${id} one-shot, ${length} bytes`);

      const pieces = createHasher(id);
      for (const piece of splitRandomly(data, rand)) pieces.update(piece);
      assert.equal(toHex(pieces.digest()), expected, `${id} in pieces, ${length} bytes`);
    }
  });
}

for (const id of /** @type {const} */ (["sha256", "sha384", "sha512"])) {
  const SUBTLE = { sha256: "SHA-256", sha384: "SHA-384", sha512: "SHA-512" };
  test(`${id}: equal to SubtleCrypto for random inputs and random splits`, async () => {
    const rand = rng(101);
    for (const length of [0, 1, 127, 128, 129, 300, 5000, 70000]) {
      const data = new Uint8Array(length).map(() => Math.floor(rand() * 256));
      const subtle = new Uint8Array(await crypto.subtle.digest(SUBTLE[id], data));
      const hasher = createHasher(id);
      for (const piece of splitRandomly(data, rand)) hasher.update(piece);
      assert.equal(toHex(hasher.digest()), toHex(subtle), `${id}, ${length} bytes`);
    }
  });
}

test("a digest can only be taken once, and nothing can be added afterwards", () => {
  const h = createHasher("sha256");
  h.update(new Uint8Array([1, 2, 3]));
  h.digest();
  assert.throws(() => h.digest(), /already finished/);
  assert.throws(() => h.update(new Uint8Array([4])), /already finished/);
});
