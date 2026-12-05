/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The shared state the views use: the chosen algorithm, the history, the sound
// setting and the milestone moments (burst of particles plus an optional chime).
import { ALGORITHMS, DEFAULT_ALGORITHM, isAlgorithmId } from "../hash/algorithms.js";
import { byId } from "../ui/dom.js";
import { celebrate } from "../ui/motion.js";
import { playChime } from "../ui/sound.js";
import { createHistoryStore } from "./history-store.js";
import { PREF_KEYS, readChoice, writeChoice } from "./prefs.js";

/** @typedef {import("../hash/algorithms.js").AlgorithmId} AlgorithmId */

/**
 * @param {Storage | null} storage
 */
export function createApp(storage) {
  const algorithmIds = /** @type {AlgorithmId[]} */ (ALGORITHMS.map((a) => a.id));
  let algorithm = readChoice(storage, PREF_KEYS.algorithm, algorithmIds, DEFAULT_ALGORITHM);
  // Off by default: a chime in a shared office is more of an interruption than a treat.
  let sound = readChoice(storage, PREF_KEYS.sound, ["on", "off"], "off") === "on";
  const history = createHistoryStore(storage);
  /** @type {Set<(id: AlgorithmId) => void>} */
  const algorithmListeners = new Set();
  /** @type {Set<(on: boolean) => void>} */
  const soundListeners = new Set();

  return {
    history,
    /** @returns {AlgorithmId} */
    getAlgorithm: () => algorithm,
    /** @param {string} id */
    setAlgorithm(id) {
      if (!isAlgorithmId(id) || id === algorithm) return;
      algorithm = id;
      writeChoice(storage, PREF_KEYS.algorithm, id);
      for (const fn of algorithmListeners) fn(id);
    },
    /** @param {(id: AlgorithmId) => void} fn @returns {() => void} */
    onAlgorithmChange(fn) {
      algorithmListeners.add(fn);
      return () => algorithmListeners.delete(fn);
    },
    soundOn: () => sound,
    /** @param {boolean} on */
    setSound(on) {
      sound = on;
      writeChoice(storage, PREF_KEYS.sound, on ? "on" : "off");
      for (const fn of soundListeners) fn(on);
    },
    /** @param {(on: boolean) => void} fn @returns {() => void} */
    onSoundChange(fn) {
      soundListeners.add(fn);
      return () => soundListeners.delete(fn);
    },
    /**
     * True only the first time it is asked on this device: used for the
     * "first match" celebration.
     * @returns {boolean}
     */
    firstMatchNow() {
      if (readChoice(storage, PREF_KEYS.firstMatch, ["yes", "no"], "no") === "yes") return false;
      writeChoice(storage, PREF_KEYS.firstMatch, "yes");
      return true;
    },
    /** @param {Element | null} [origin] A milestone: particles, and a chime if sound is on. */
    milestone(origin = null) {
      celebrate(byId("confetti"), origin);
      if (sound) playChime();
    },
  };
}

/** @typedef {ReturnType<typeof createApp>} App */
