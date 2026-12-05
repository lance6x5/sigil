/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Runs in the browser. The JavaScript hashers must agree with the browser's own
// SubtleCrypto on the test vectors and on random inputs, split at random points.
import { assert, run, test } from "./harness.js";
import { createHasher, toHex } from "../../src/hash/hasher.js";
import { hashBlob, hashText } from "../../src/hash/file-hash.js";

/** @param {string} s */
const utf8 = (s) => new TextEncoder().encode(s);

/** @param {string} name @param {Uint8Array} bytes */
async function subtleHex(name, bytes) {
  return toHex(new Uint8Array(await crypto.subtle.digest(name, /** @type {BufferSource} */ (bytes))));
}

const SUBTLE = { sha256: "SHA-256", sha384: "SHA-384", sha512: "SHA-512" };
const MILLION_A = new Uint8Array(1_000_000).fill(0x61);

for (const id of /** @type {const} */ (["sha256", "sha384", "sha512"])) {
  test(`${id}: the JavaScript hasher equals SubtleCrypto on the vectors`, async () => {
    for (const bytes of [new Uint8Array(0), utf8("abc"), MILLION_A]) {
      const js = createHasher(id);
      js.update(bytes);
      assert(toHex(js.digest()) === (await subtleHex(SUBTLE[id], bytes)), `${id} differs on ${bytes.length} bytes`);
    }
  });
}

test("random inputs split at random points equal SubtleCrypto (SHA-256, SHA-512)", async () => {
  let seed = 12345;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 0x100000000);
  for (const id of /** @type {const} */ (["sha256", "sha512"])) {
    for (const length of [0, 55, 128, 129, 4096, 100_003]) {
      const data = new Uint8Array(length).map(() => Math.floor(rand() * 256));
      const hasher = createHasher(id);
      for (let at = 0; at < length; ) {
        const n = 1 + Math.floor(rand() * 500);
        hasher.update(data.subarray(at, at + n));
        at += n;
      }
      assert(toHex(hasher.digest()) === (await subtleHex(SUBTLE[id], data)), `${id} on ${length} bytes`);
    }
  }
});

test("a large file, read in chunks, gives the same digest as SubtleCrypto on the whole", async () => {
  const data = new Uint8Array(9 * 1024 * 1024).map((_, i) => (i * 31 + (i >> 9)) & 0xff);
  const blob = new Blob([data]);
  const chunked = await hashBlob(blob, "sha256");
  assert(chunked === (await subtleHex("SHA-256", data)), "chunked SHA-256 differs");
  return `${(data.length / 1048576).toFixed(0)} MB`;
});

test("the same text gives the same hash through SubtleCrypto and the JavaScript path", async () => {
  const text = "Sigil checks hashes. ✓ Unicode and\nnew lines included.\n";
  for (const id of /** @type {const} */ (["sha256", "sha384", "sha512"])) {
    assert((await hashText(text, id)) === (await subtleHex(SUBTLE[id], utf8(text))), id);
  }
});

run();
