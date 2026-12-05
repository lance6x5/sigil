/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { baseName, parseChecksumFile } from "../../src/hash/checksum-file.js";

const SHA256_EMPTY = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
const MD5_EMPTY = "d41d8cd98f00b204e9800998ecf8427e";
const SHA1_EMPTY = "da39a3ee5e6b4b0d3255bfef95601890afd80709";

test("reads the sha256sum layout, with two spaces or a star for binary mode", () => {
  const text = [`${SHA256_EMPTY}  first.zip`, `${SHA256_EMPTY.toUpperCase()} *second.iso`, ""].join("\n");
  const { entries, problems } = parseChecksumFile(text);
  assert.deepEqual(problems, []);
  assert.deepEqual(entries, [
    { line: 1, name: "first.zip", expected: SHA256_EMPTY, algorithm: "sha256" },
    { line: 2, name: "second.iso", expected: SHA256_EMPTY, algorithm: "sha256" },
  ]);
});

test("picks the algorithm from the hash length, so a file can mix them", () => {
  const { entries } = parseChecksumFile(`${MD5_EMPTY}  a.txt\n${SHA1_EMPTY}  b.txt\n`);
  assert.deepEqual(
    entries.map((e) => e.algorithm),
    ["md5", "sha1"],
  );
});

test("skips blank lines and comments, and copes with Windows line endings", () => {
  const text = `# SHA256SUMS for the April release\r\n\r\n${SHA256_EMPTY}  a.bin\r\n   \r\n`;
  const { entries, problems } = parseChecksumFile(text);
  assert.deepEqual(problems, []);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].line, 3);
});

test("reads the BSD style, where the algorithm is named on the line", () => {
  const { entries, problems } = parseChecksumFile(`SHA256 (report final.pdf) = ${SHA256_EMPTY}\n`);
  assert.deepEqual(problems, []);
  assert.deepEqual(entries, [{ line: 1, name: "report final.pdf", expected: SHA256_EMPTY, algorithm: "sha256" }]);
});

test("reports lines it can't read, with the line number and the reason", () => {
  const text = [`${SHA256_EMPTY}  good.bin`, "this is not a checksum", `abc123  short.bin`, "BSD (x) = " + SHA256_EMPTY, ""].join("\n");
  const { entries, problems } = parseChecksumFile(text);
  assert.equal(entries.length, 1);
  assert.deepEqual(
    problems.map((p) => p.line),
    [2, 3, 4],
  );
  assert.match(problems[0].reason, /Not a checksum line/);
  assert.match(problems[1].reason, /6 characters/);
});

test("a BSD line whose hash doesn't fit its algorithm is reported", () => {
  const { entries, problems } = parseChecksumFile(`MD5 (a.bin) = ${SHA256_EMPTY}\n`);
  assert.equal(entries.length, 0);
  assert.equal(problems.length, 1);
  assert.match(problems[0].reason, /right length for MD5/);
});

test("a backslash-escaped GNU line unescapes the file name", () => {
  const { entries } = parseChecksumFile(`\\${SHA256_EMPTY}  back\\\\slash\\nline.txt\n`);
  assert.equal(entries[0].name, "back\\slash\nline.txt");
});

test("baseName drops any folders from a listed name", () => {
  assert.equal(baseName("dist/app.zip"), "app.zip");
  assert.equal(baseName("C:\\Downloads\\app.zip"), "app.zip");
  assert.equal(baseName("plain.txt"), "plain.txt");
});

test("an empty file has no entries and no problems", () => {
  assert.deepEqual(parseChecksumFile(""), { entries: [], problems: [] });
});
