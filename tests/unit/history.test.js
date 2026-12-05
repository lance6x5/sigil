/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The history: pure list logic, tolerant reading of what was saved, and the
// store that writes it to storage.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HISTORY_LIMIT,
  addEntry,
  makeEntry,
  parseHistory,
  removeEntry,
  serializeHistory,
  updateEntry,
} from "../../src/hash/history.js";
import { HISTORY_KEY, createHistoryStore } from "../../src/app/history-store.js";
import { PREF_KEYS, readChoice, writeChoice } from "../../src/app/prefs.js";
import { oppositeTheme, resolveTheme } from "../../src/app/theme.js";

const HASH = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

/** @param {string} id @param {Partial<import("../../src/hash/history.js").HistoryEntry>} [over] */
function entry(id, over = {}) {
  return makeEntry({ kind: "file", name: `${id}.bin`, algorithm: "sha256", hash: HASH, result: null, ...over }, id, "2026-12-04T10:00:00.000Z");
}

/** A Storage stand-in: a Map with the same methods. */
function fakeStorage() {
  const data = new Map();
  return {
    data,
    getItem: (/** @type {string} */ k) => (data.has(k) ? data.get(k) : null),
    setItem: (/** @type {string} */ k, /** @type {string} */ v) => data.set(k, String(v)),
    removeItem: (/** @type {string} */ k) => data.delete(k),
  };
}

test("new entries go on the top and the list never grows past its limit", () => {
  let list = [];
  for (let i = 0; i < HISTORY_LIMIT + 5; i++) list = addEntry(list, entry(`e${i}`));
  assert.equal(list.length, HISTORY_LIMIT);
  assert.equal(list[0].id, `e${HISTORY_LIMIT + 4}`);
  assert.equal(list[HISTORY_LIMIT - 1].id, "e5");
});

test("a verdict can be added later, and an entry can be removed", () => {
  let list = addEntry([], entry("one"));
  list = addEntry(list, entry("two"));
  list = updateEntry(list, "one", { result: "match" });
  assert.equal(list.find((e) => e.id === "one")?.result, "match");
  list = removeEntry(list, "two");
  assert.deepEqual(
    list.map((e) => e.id),
    ["one"],
  );
});

test("names are shortened and hashes are stored in lowercase", () => {
  const e = makeEntry({ kind: "text", name: "x".repeat(500), algorithm: "md5", hash: "ABCDEF0123456789abcdef0123456789", result: null }, "id", "t");
  assert.equal(e.name.length, 200);
  assert.equal(e.hash, "abcdef0123456789abcdef0123456789");
});

test("what was saved is read back, and anything odd is dropped", () => {
  const good = [entry("a"), entry("b", { result: "mismatch" })];
  const raw = serializeHistory(good);
  assert.deepEqual(parseHistory(raw), good);

  const mixed = JSON.stringify({
    version: 1,
    entries: [good[0], { id: "bad", kind: "spreadsheet", name: "x", algorithm: "sha256", hash: HASH, result: null, at: "t" }, null, 42],
  });
  assert.deepEqual(parseHistory(mixed), [good[0]]);
});

test("unreadable, unversioned or non-hex saves give an empty history instead of an error", () => {
  assert.deepEqual(parseHistory(null), []);
  assert.deepEqual(parseHistory("not json {"), []);
  assert.deepEqual(parseHistory(JSON.stringify({ version: 2, entries: [entry("a")] })), []);
  assert.deepEqual(parseHistory(JSON.stringify({ entries: [entry("a")] })), []);
  const notHex = { ...entry("a"), hash: "zz-not-hex" };
  assert.deepEqual(parseHistory(JSON.stringify({ version: 1, entries: [notHex] })), []);
});

test("the store saves each change to storage and reloads it on start", () => {
  const storage = fakeStorage();
  const first = createHistoryStore(/** @type {any} */ (storage));
  let calls = 0;
  first.subscribe(() => calls++);
  const id = first.add({ kind: "file", name: "a.iso", algorithm: "sha512", hash: "ab".repeat(64), result: null });
  first.update(id, { result: "match" });
  assert.equal(calls, 2);
  assert.ok(storage.data.get(HISTORY_KEY), "saved under the history key");

  const second = createHistoryStore(/** @type {any} */ (storage));
  assert.equal(second.list().length, 1);
  assert.equal(second.list()[0].result, "match");
  second.remove(second.list()[0].id);
  assert.equal(second.list().length, 0);
});

test("the store still works when storage is blocked", () => {
  const blocked = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("full");
    },
  };
  const store = createHistoryStore(/** @type {any} */ (blocked));
  assert.deepEqual(store.list(), []);
  store.add({ kind: "text", name: "Text (3 characters)", algorithm: "md5", hash: "ab".repeat(16), result: null });
  assert.equal(store.list().length, 1);
});

test("preferences fall back when missing, unknown or blocked", () => {
  const storage = fakeStorage();
  assert.equal(readChoice(/** @type {any} */ (storage), PREF_KEYS.theme, ["light", "dark", "system"], "system"), "system");
  storage.setItem(PREF_KEYS.theme, "dark");
  assert.equal(readChoice(/** @type {any} */ (storage), PREF_KEYS.theme, ["light", "dark", "system"], "system"), "dark");
  storage.setItem(PREF_KEYS.theme, "purple");
  assert.equal(readChoice(/** @type {any} */ (storage), PREF_KEYS.theme, ["light", "dark", "system"], "system"), "system");
  assert.equal(readChoice(null, PREF_KEYS.sound, ["on", "off"], "off"), "off");
  assert.equal(writeChoice(null, PREF_KEYS.sound, "on"), true);
  assert.equal(
    writeChoice({ setItem: () => { throw new Error("no"); } }, PREF_KEYS.sound, "on"),
    false,
  );
});

test("the theme follows the saved choice, then the device setting", () => {
  assert.equal(resolveTheme("light", true), "light");
  assert.equal(resolveTheme("dark", false), "dark");
  assert.equal(resolveTheme("system", true), "dark");
  assert.equal(resolveTheme("system", false), "light");
  assert.equal(oppositeTheme("light"), "dark");
  assert.equal(oppositeTheme("dark"), "light");
});
