/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The history of recent checks: names and hashes only, never file contents or
// the text that was hashed. Pure functions; the store that saves them lives in
// src/app/history-store.js.
import { isAlgorithmId } from "./algorithms.js";

/** @typedef {import("./algorithms.js").AlgorithmId} AlgorithmId */
/** @typedef {"file" | "text" | "checksum"} CheckKind */
/** @typedef {"match" | "mismatch" | null} Verdict */
/**
 * @typedef {object} HistoryEntry
 * @property {string} id
 * @property {string} at ISO time.
 * @property {CheckKind} kind
 * @property {string} name
 * @property {AlgorithmId} algorithm
 * @property {string} hash Lowercase hex.
 * @property {Verdict} result Null when nothing was compared.
 */

export const HISTORY_LIMIT = 50;
const FORMAT_VERSION = 1;
const NAME_LIMIT = 200;
const KINDS = /** @type {const} */ (["file", "text", "checksum"]);

/**
 * @param {unknown} value
 * @returns {value is Verdict}
 */
function isVerdict(value) {
  return value === null || value === "match" || value === "mismatch";
}

/**
 * @param {unknown} value
 * @returns {value is HistoryEntry}
 */
export function isHistoryEntry(value) {
  if (!value || typeof value !== "object") return false;
  const e = /** @type {Record<string, unknown>} */ (value);
  return (
    typeof e.id === "string" &&
    typeof e.at === "string" &&
    KINDS.some((k) => k === e.kind) &&
    typeof e.name === "string" &&
    isAlgorithmId(e.algorithm) &&
    typeof e.hash === "string" &&
    /^[0-9a-f]{32,128}$/.test(e.hash) &&
    isVerdict(e.result)
  );
}

/**
 * @param {{ kind: CheckKind, name: string, algorithm: AlgorithmId, hash: string, result: Verdict }} fields
 * @param {string} id
 * @param {string} at
 * @returns {HistoryEntry}
 */
export function makeEntry(fields, id, at) {
  return {
    id,
    at,
    kind: fields.kind,
    name: fields.name.slice(0, NAME_LIMIT),
    algorithm: fields.algorithm,
    hash: fields.hash.toLowerCase(),
    result: fields.result,
  };
}

/**
 * Newest first, at most HISTORY_LIMIT entries.
 * @param {HistoryEntry[]} list
 * @param {HistoryEntry} entry
 * @returns {HistoryEntry[]}
 */
export function addEntry(list, entry) {
  return [entry, ...list].slice(0, HISTORY_LIMIT);
}

/**
 * @param {HistoryEntry[]} list
 * @param {string} id
 * @param {Partial<Pick<HistoryEntry, "result">>} patch
 * @returns {HistoryEntry[]}
 */
export function updateEntry(list, id, patch) {
  return list.map((e) => (e.id === id ? { ...e, ...patch } : e));
}

/**
 * @param {HistoryEntry[]} list
 * @param {string} id
 * @returns {HistoryEntry[]}
 */
export function removeEntry(list, id) {
  return list.filter((e) => e.id !== id);
}

/**
 * Reads what was saved. Anything unexpected is dropped rather than breaking the app.
 * @param {string | null} raw
 * @returns {HistoryEntry[]}
 */
export function parseHistory(raw) {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw);
    if (!data || data.version !== FORMAT_VERSION || !Array.isArray(data.entries)) return [];
    return data.entries.filter(isHistoryEntry).slice(0, HISTORY_LIMIT);
  } catch {
    return [];
  }
}

/**
 * @param {HistoryEntry[]} list
 * @returns {string}
 */
export function serializeHistory(list) {
  return JSON.stringify({ version: FORMAT_VERSION, entries: list.slice(0, HISTORY_LIMIT) });
}
