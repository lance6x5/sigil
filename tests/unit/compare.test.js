/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { compareHashes, normalizeHash, verdictFor } from "../../src/hash/compare.js";

const COMPUTED = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

test("normalizing ignores case and any whitespace, including line breaks", () => {
  assert.equal(normalizeHash("BA78 16BF\n8F01\tcfea  "), "ba7816bf8f01cfea");
  assert.equal(normalizeHash("   abc  "), "abc");
  assert.equal(normalizeHash(""), "");
});

test("the same hash in another case or spacing matches", () => {
  const spaced = COMPUTED.toUpperCase().replace(/(.{8})/g, "$1 ");
  const r = compareHashes(COMPUTED, `\n${spaced}\n`);
  assert.equal(r.status, "match");
  assert.deepEqual(r.differences, []);
});

test("an empty expected value is 'empty', not a mismatch", () => {
  for (const input of ["", "   ", "\n"]) {
    assert.equal(compareHashes(COMPUTED, input).status, "empty");
  }
});

test("a single wrong character is reported at its exact position", () => {
  const wrong = `${COMPUTED.slice(0, 5)}0${COMPUTED.slice(6)}`;
  const r = compareHashes(COMPUTED, wrong);
  assert.equal(r.status, "mismatch");
  assert.deepEqual(r.differences, [{ index: 5, expected: "0", actual: COMPUTED[5] }]);
});

test("several differences are all listed, in order", () => {
  const r = compareHashes("abcdef", "abXdeZ");
  assert.deepEqual(
    r.differences.map((d) => d.index),
    [2, 5],
  );
  assert.equal(r.differences[1].expected, "z");
});

test("a value that is too short or too long differs past the end", () => {
  const short = compareHashes("abcd", "abc");
  assert.equal(short.status, "mismatch");
  assert.deepEqual(short.differences, [{ index: 3, expected: "", actual: "d" }]);

  const long = compareHashes("abc", "abcdd");
  assert.deepEqual(long.differences, [
    { index: 3, expected: "d", actual: "" },
    { index: 4, expected: "d", actual: "" },
  ]);
});

test("a hash of another algorithm's length gets a hint naming it", () => {
  const sha1Value = "a9993e364706816aba3e25717850c26c9cd0d89d";
  const r = compareHashes(COMPUTED, sha1Value);
  assert.equal(r.status, "mismatch");
  assert.match(r.hint ?? "", /SHA-1 value/);
});

test("a length that matches no algorithm gets a plain count", () => {
  const r = compareHashes(COMPUTED, "abc");
  assert.match(r.hint ?? "", /3 characters/);
});

test("verdicts for the history: match, mismatch, or nothing compared", () => {
  assert.equal(verdictFor("match"), "match");
  assert.equal(verdictFor("mismatch"), "mismatch");
  assert.equal(verdictFor("empty"), null);
});
