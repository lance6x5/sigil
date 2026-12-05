/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Small settings kept on this device, with a fallback whenever storage is
// blocked (private windows, strict settings) or holds something unexpected.

export const PREF_KEYS = Object.freeze({
  theme: "sigil.theme",
  sound: "sigil.sound",
  algorithm: "sigil.algorithm",
  firstMatch: "sigil.first-match-seen",
});

/**
 * @template {string} T
 * @param {Storage | null} storage
 * @param {string} key
 * @param {readonly T[]} choices
 * @param {T} fallback
 * @returns {T}
 */
export function readChoice(storage, key, choices, fallback) {
  try {
    const value = storage?.getItem(key);
    return choices.find((c) => c === value) ?? fallback;
  } catch {
    return fallback;
  }
}

/**
 * @param {Storage | null} storage
 * @param {string} key
 * @param {string} value
 * @returns {boolean} False when the value could not be saved.
 */
export function writeChoice(storage, key, value) {
  try {
    storage?.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
