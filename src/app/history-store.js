/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Keeps the history in memory and mirrors it to localStorage. Views subscribe
// to be told when it changes.
import { addEntry, makeEntry, parseHistory, removeEntry, serializeHistory, updateEntry } from "../hash/history.js";

/** @typedef {import("../hash/history.js").HistoryEntry} HistoryEntry */
/** @typedef {import("../hash/history.js").Verdict} Verdict */
/** @typedef {import("../hash/history.js").CheckKind} CheckKind */
/** @typedef {import("../hash/algorithms.js").AlgorithmId} AlgorithmId */

export const HISTORY_KEY = "sigil.history.v1";

/** @returns {string} */
function newId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * @param {Storage | null} storage
 */
export function createHistoryStore(storage) {
  /** @type {HistoryEntry[]} */
  let list = [];
  try {
    list = parseHistory(storage?.getItem(HISTORY_KEY) ?? null);
  } catch {
    list = [];
  }
  /** @type {Set<() => void>} */
  const listeners = new Set();

  function changed() {
    try {
      storage?.setItem(HISTORY_KEY, serializeHistory(list));
    } catch {
      // Storage is full or blocked: the history still works until the page closes.
    }
    for (const fn of listeners) fn();
  }

  return {
    /** @returns {HistoryEntry[]} */
    list: () => list,
    /**
     * @param {{ kind: CheckKind, name: string, algorithm: AlgorithmId, hash: string, result: Verdict }} fields
     * @returns {string} The new entry's id.
     */
    add(fields) {
      const entry = makeEntry(fields, newId(), new Date().toISOString());
      list = addEntry(list, entry);
      changed();
      return entry.id;
    },
    /**
     * @param {string} id
     * @param {{ result: Verdict }} patch
     */
    update(id, patch) {
      if (!list.some((e) => e.id === id)) return;
      list = updateEntry(list, id, patch);
      changed();
    },
    /** @param {string} id */
    remove(id) {
      list = removeEntry(list, id);
      changed();
    },
    clear() {
      list = [];
      changed();
    },
    /** @param {() => void} fn @returns {() => void} Unsubscribe. */
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

/** @typedef {ReturnType<typeof createHistoryStore>} HistoryStore */
