/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Known answers from the published test vectors: the empty string, "abc" and
// one million 'a' characters (FIPS 180-4 and RFC 1321).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHasher, toHex } from "../../src/hash/hasher.js";
import { integerCubeRoot, integerSquareRoot, fractionBits } from "../../src/hash/constants.js";
import { SHA256_H, SHA256_K } from "../../src/hash/constants.js";

/** @param {import("../../src/hash/algorithms.js").AlgorithmId} id @param {Uint8Array} bytes */
function hex(id, bytes) {
  const h = createHasher(id);
  h.update(bytes);
  return toHex(h.digest());
}

const enc = (/** @type {string} */ s) => new TextEncoder().encode(s);
const MILLION_A = new Uint8Array(1_000_000).fill(0x61);

const VECTORS = {
  md5: {
    "": "d41d8cd98f00b204e9800998ecf8427e",
    abc: "900150983cd24fb0d6963f7d28e17f72",
    million: "7707d6ae4e027c70eea2a935c2296f21",
  },
  sha1: {
    "": "da39a3ee5e6b4b0d3255bfef95601890afd80709",
    abc: "a9993e364706816aba3e25717850c26c9cd0d89d",
    million: "34aa973cd4c4daa4f61eeb2bdbad27316534016f",
  },
  sha256: {
    "": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    abc: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    million: "cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0",
  },
  sha384: {
    "": "38b060a751ac96384cd9327eb1b1e36a21fdb71114be07434c0cc7bf63f6e1da274edebfe76f65fbd51ad2f14898b95b",
    abc: "cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7",
    million: "9d0e1809716474cb086e834e310a4a1ced149e9c00f248527972cec5704c2a5b07b8b3dc38ecc4ebae97ddd87f3d8985",
  },
  sha512: {
    "": "cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e",
    abc: "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f",
    million: "e718483d0ce769644e2e42c7bc15b4638e1f98b13b2044285632a803afa973ebde0ff244877ea60a4cb0432ce577c31beb009c5c2c49aa2e4eadb217ad8cc09b",
  },
};

for (const [id, cases] of Object.entries(VECTORS)) {
  test(`${id} matches the published vectors`, () => {
    /** @type {import("../../src/hash/algorithms.js").AlgorithmId} */
    const algorithm = /** @type {any} */ (id);
    assert.equal(hex(algorithm, new Uint8Array(0)), cases[""], "empty string");
    assert.equal(hex(algorithm, enc("abc")), cases.abc, '"abc"');
    assert.equal(hex(algorithm, MILLION_A), cases.million, "one million 'a'");
  });
}

test("the round constants come from primes, as the standard defines them", () => {
  // Spot checks against the published tables: SHA-256 K[0] and K[63], and
  // the starting value H0.
  assert.equal(SHA256_K[0], 0x428a2f98);
  assert.equal(SHA256_K[63], 0xc67178f2);
  assert.equal(SHA256_H[0], 0x6a09e667);
  assert.equal(Number(fractionBits(2, 2, 32)), 0x6a09e667);
});

test("integer roots are exact at the boundaries", () => {
  assert.equal(integerSquareRoot(99n), 9n);
  assert.equal(integerSquareRoot(100n), 10n);
  assert.equal(integerCubeRoot(26n), 2n);
  assert.equal(integerCubeRoot(27n), 3n);
  assert.equal(integerCubeRoot(28n), 3n);
});
