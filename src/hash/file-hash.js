/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Hashing whole inputs. Small inputs use the browser's SubtleCrypto where it
// has the algorithm. Large files are read in chunks, so memory stays flat and
// the page can show progress; those chunks go through the JavaScript hashers.
import { algorithmById } from "./algorithms.js";
import { createHasher, toHex } from "./hasher.js";

/** @typedef {import("./algorithms.js").AlgorithmId} AlgorithmId */

/** Files up to this size are read whole and passed to SubtleCrypto. */
export const SMALL_LIMIT = 8 * 1024 * 1024;
/** Chunk size for large files. */
export const CHUNK_SIZE = 1024 * 1024;

/**
 * @typedef {object} HashBlobOptions
 * @property {(fraction: number) => void} [onProgress] Called with 0 to 1.
 * @property {AbortSignal} [signal]
 * @property {number} [smallLimit]
 * @property {number} [chunkSize]
 */

/** Give the browser a moment to paint and handle input between chunks. */
function pause() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Hex digest of a file or blob.
 * @param {Blob} blob
 * @param {AlgorithmId} id
 * @param {HashBlobOptions} [options]
 * @returns {Promise<string>}
 */
export async function hashBlob(blob, id, options = {}) {
  const { onProgress, signal, smallLimit = SMALL_LIMIT, chunkSize = CHUNK_SIZE } = options;
  const algorithm = algorithmById(id);
  signal?.throwIfAborted();
  if (algorithm.subtle && blob.size <= smallLimit && globalThis.crypto?.subtle) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    signal?.throwIfAborted();
    onProgress?.(1);
    return toHex(new Uint8Array(await crypto.subtle.digest(algorithm.subtle, bytes)));
  }
  const hasher = createHasher(id);
  let done = 0;
  onProgress?.(0);
  while (done < blob.size) {
    signal?.throwIfAborted();
    const chunk = new Uint8Array(await blob.slice(done, done + chunkSize).arrayBuffer());
    if (chunk.length === 0) throw new Error("The file changed while it was being read.");
    hasher.update(chunk);
    done += chunk.length;
    onProgress?.(done / blob.size);
    await pause();
  }
  return toHex(hasher.digest());
}

/**
 * Hex digest of text, as UTF-8 bytes exactly as typed (line endings included).
 * @param {string} text
 * @param {AlgorithmId} id
 * @returns {Promise<string>}
 */
export async function hashText(text, id) {
  const bytes = new TextEncoder().encode(text);
  const algorithm = algorithmById(id);
  if (algorithm.subtle && bytes.length <= SMALL_LIMIT && globalThis.crypto?.subtle) {
    return toHex(new Uint8Array(await crypto.subtle.digest(algorithm.subtle, bytes)));
  }
  const hasher = createHasher(id);
  hasher.update(bytes);
  return toHex(hasher.digest());
}
