/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Reads checksum files: the "hash  file name" lines that sha256sum, md5sum and
// SHA256SUMS files use, plus the BSD style "SHA256 (name) = hash".
import { algorithmForHexLength } from "./algorithms.js";

/** @typedef {import("./algorithms.js").AlgorithmId} AlgorithmId */
/**
 * @typedef {object} ChecksumEntry
 * @property {number} line 1-based line number in the file.
 * @property {string} name File name as listed (may include folders).
 * @property {string} expected Lowercase hex digest.
 * @property {AlgorithmId} algorithm
 */
/**
 * @typedef {object} ChecksumProblem
 * @property {number} line
 * @property {string} text The line as written, shortened.
 * @property {string} reason
 */

const GNU_LINE = /^([0-9a-fA-F]+) [ *](.+)$/;
const BSD_LINE = /^(MD5|SHA1|SHA256|SHA384|SHA512) \((.+)\) = ([0-9a-fA-F]+)$/;
/** @type {Record<string, AlgorithmId>} */
const BSD_NAMES = { MD5: "md5", SHA1: "sha1", SHA256: "sha256", SHA384: "sha384", SHA512: "sha512" };

/**
 * @param {string} text
 * @returns {{ entries: ChecksumEntry[], problems: ChecksumProblem[] }}
 */
export function parseChecksumFile(text) {
  /** @type {ChecksumEntry[]} */
  const entries = [];
  /** @type {ChecksumProblem[]} */
  const problems = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1;
    const body = raw.trim();
    if (body === "" || body.startsWith("#")) return;
    const shown = body.length > 80 ? `${body.slice(0, 77)}...` : body;
    const problem = (/** @type {string} */ reason) => problems.push({ line, text: shown, reason });

    const bsd = BSD_LINE.exec(body);
    if (bsd) {
      const algorithm = BSD_NAMES[bsd[1]];
      const hash = bsd[3].toLowerCase();
      if (algorithmForHexLength(hash.length)?.id !== algorithm) {
        return problem(`The hash isn't the right length for ${bsd[1]}.`);
      }
      return entries.push({ line, name: bsd[2], expected: hash, algorithm });
    }

    // GNU style. A leading backslash means the name had a newline or backslash in it.
    const escaped = body.startsWith("\\");
    const match = GNU_LINE.exec(escaped ? body.slice(1) : body);
    if (!match) return problem("Not a checksum line. Each line should be a hash, a space, and a file name.");
    const hash = match[1].toLowerCase();
    const name = escaped ? match[2].replace(/\\n/g, "\n").replace(/\\\\/g, "\\") : match[2];
    const algorithm = algorithmForHexLength(hash.length);
    if (!algorithm) return problem(`A hash of ${hash.length} characters isn't MD5, SHA-1, SHA-256, SHA-384 or SHA-512.`);
    entries.push({ line, name, expected: hash, algorithm: algorithm.id });
  });
  return { entries, problems };
}

/**
 * The name a checksum line refers to, without any folders.
 * @param {string} name
 * @returns {string}
 */
export function baseName(name) {
  return name.split(/[\\/]/).pop() ?? name;
}
