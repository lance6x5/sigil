/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Hashing whole inputs: the chunked path must agree with the one-shot path,
// report progress, and stop when cancelled.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { hashBlob, hashText, SMALL_LIMIT } from "../../src/hash/file-hash.js";

const data = randomBytes(300_000);

test("a blob hashed in small chunks equals the same blob hashed whole, and equals Node's digest", async () => {
  const blob = new Blob([data]);
  for (const id of /** @type {const} */ (["md5", "sha1", "sha256", "sha384", "sha512"])) {
    const expected = createHash(id).update(data).digest("hex");
    const chunked = await hashBlob(blob, id, { smallLimit: 0, chunkSize: 7001 });
    const whole = await hashBlob(blob, id);
    assert.equal(chunked, expected, `${id} in chunks`);
    assert.equal(whole, expected, `${id} whole`);
  }
});

test("progress is reported in order, from 0 up to 1", async () => {
  const seen = [];
  await hashBlob(new Blob([data]), "sha256", { smallLimit: 0, chunkSize: 50_000, onProgress: (p) => seen.push(p) });
  assert.equal(seen[0], 0);
  assert.equal(seen.at(-1), 1);
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] >= seen[i - 1], "never goes backwards");
  assert.ok(seen.length > 3, "reports several steps for a multi-chunk file");
});

test("an empty file has the digest of the empty string", async () => {
  assert.equal(await hashBlob(new Blob([]), "sha256"), createHash("sha256").digest("hex"));
  assert.equal(await hashBlob(new Blob([]), "md5", { smallLimit: 0 }), createHash("md5").digest("hex"));
});

test("a cancelled hash stops with an AbortError and returns nothing", async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(hashBlob(new Blob([data]), "sha256", { signal: controller.signal }), { name: "AbortError" });
});

test("a cancelled chunked hash stops part way through", async () => {
  const controller = new AbortController();
  let chunks = 0;
  await assert.rejects(
    hashBlob(new Blob([data]), "sha512", {
      smallLimit: 0,
      chunkSize: 1000,
      signal: controller.signal,
      onProgress: () => {
        if (++chunks === 3) controller.abort();
      },
    }),
    { name: "AbortError" },
  );
  assert.equal(chunks, 3);
});

test("the small-file limit is 8 MB, the size above which files are read in chunks", () => {
  assert.equal(SMALL_LIMIT, 8 * 1024 * 1024);
});

test("text is hashed as UTF-8 exactly as typed, so a line ending changes the hash", async () => {
  const plain = await hashText("hello", "sha256");
  assert.equal(plain, createHash("sha256").update("hello", "utf8").digest("hex"));
  assert.equal(await hashText("hello\n", "sha256") === plain, false);
  assert.equal(await hashText("héllo ✓", "md5"), createHash("md5").update("héllo ✓", "utf8").digest("hex"));
});
