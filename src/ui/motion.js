/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Motion helpers. Every helper here checks prefers-reduced-motion and, when it
// is set, shows the final state at once: no scrambling, no counting, no
// particles. CSS handles the rest (see styles.css).
import { h } from "./dom.js";

/** @returns {boolean} */
export function reduceMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

/** @type {WeakMap<Element, { value: number, frame: number }>} */
const counters = new WeakMap();

/**
 * Count an element's number up (or down) to `to`.
 * @param {HTMLElement} el
 * @param {number} to
 * @param {(n: number) => string} [format]
 */
export function countUp(el, to, format = (n) => Math.round(n).toLocaleString()) {
  const previous = counters.get(el);
  if (previous) cancelAnimationFrame(previous.frame);
  const from = previous?.value ?? 0;
  const state = { value: to, frame: 0 };
  counters.set(el, state);
  if (reduceMotion() || from === to) {
    el.textContent = format(to);
    return;
  }
  const start = performance.now();
  const duration = 650;
  /** @param {number} now */
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - (1 - t) ** 3;
    el.textContent = format(t >= 1 ? to : from + (to - from) * eased);
    if (t < 1) state.frame = requestAnimationFrame(step);
  };
  state.frame = requestAnimationFrame(step);
}

/** @type {WeakMap<HTMLElement, object>} */
const reveals = new WeakMap();
const HEX = "0123456789abcdef";

/** @param {number} n */
function scramble(n) {
  let out = "";
  for (let i = 0; i < n; i++) out += HEX[Math.floor(Math.random() * 16)];
  return out;
}

/**
 * Show a hash: characters resolve left to right out of random hex. Resolves
 * when the last character has settled.
 * @param {HTMLElement} el
 * @param {string} text
 * @returns {Promise<void>}
 */
export function revealText(el, text) {
  const token = {};
  reveals.set(el, token);
  el.textContent = text;
  if (reduceMotion() || text.length === 0) return Promise.resolve();
  const perChar = Math.max(4, Math.min(24, 700 / text.length));
  const start = performance.now();
  return new Promise((resolve) => {
    /** @param {number} now */
    const step = (now) => {
      if (reveals.get(el) !== token) return resolve();
      const settled = Math.min(text.length, Math.floor((now - start) / perChar));
      if (settled >= text.length) {
        el.textContent = text;
        return resolve();
      }
      el.textContent = text.slice(0, settled) + scramble(text.length - settled);
      requestAnimationFrame(step);
    };
    el.textContent = scramble(text.length);
    requestAnimationFrame(step);
  });
}

const CONFETTI_COLORS = ["#5B4BDB", "#A595FF", "#1C6B3A", "#7EE0A6", "#F2B33D", "#FF8A80"];

/**
 * A short burst of particles from the middle of the screen (or from `origin`).
 * @param {HTMLElement} layer
 * @param {Element | null} [origin]
 */
export function celebrate(layer, origin = null) {
  if (reduceMotion()) return;
  const box = origin?.getBoundingClientRect();
  const x = box ? box.left + box.width / 2 : window.innerWidth / 2;
  const y = box ? box.top + box.height / 2 : window.innerHeight / 3;
  for (let i = 0; i < 40; i++) {
    const piece = h("span", { class: "confetto", "aria-hidden": "true" });
    piece.style.backgroundColor = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    layer.append(piece);
    const angle = Math.random() * Math.PI * 2;
    const distance = 90 + Math.random() * 170;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance - 40;
    const spin = (Math.random() - 0.5) * 720;
    const animation = piece.animate(
      [
        { transform: `translate(${x}px, ${y}px) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${x + dx}px, ${y + dy + 140}px) rotate(${spin}deg)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 600, easing: "cubic-bezier(.2,.6,.4,1)", fill: "forwards" },
    );
    animation.onfinish = () => piece.remove();
  }
}
