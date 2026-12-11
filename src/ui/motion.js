/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Motion helpers. Every helper here checks prefers-reduced-motion and, when it
// is set, shows the final state at once: no typing out, no counting, no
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

/**
 * Show a hash the way a teleprinter would: characters are struck one after
 * another, left to right, with a block cursor at the print head. The
 * characters still to come hold their place (invisibly), so the line never
 * reflows while it types. Resolves when the last character is printed.
 * @param {HTMLElement} el
 * @param {string} text
 * @returns {Promise<void>}
 */
export function revealText(el, text) {
  const token = {};
  reveals.set(el, token);
  el.classList.remove("is-typing");
  el.textContent = text;
  if (reduceMotion() || text.length === 0) return Promise.resolve();
  const perChar = Math.max(6, Math.min(24, 900 / text.length));
  const typed = h("span", { class: "typed" });
  const head = h("span", { class: "print-head" });
  const rest = h("span", { class: "untyped" });
  /** @param {number} n */
  const paint = (n) => {
    typed.textContent = text.slice(0, n);
    head.textContent = text.slice(n, n + 1);
    rest.textContent = text.slice(n + 1);
  };
  paint(0);
  el.replaceChildren(typed, head, rest);
  el.classList.add("is-typing");
  const start = performance.now();
  return new Promise((resolve) => {
    /** @param {number} now */
    const step = (now) => {
      // Replaced or cleared meanwhile: leave the element to its new owner.
      if (reveals.get(el) !== token || typed.parentNode !== el) return resolve();
      const n = Math.floor((now - start) / perChar);
      if (n >= text.length) {
        el.classList.remove("is-typing");
        el.textContent = text;
        return resolve();
      }
      paint(n);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

const GLYPHS = "0123456789abcdef#*+";

/**
 * A short burst of printed characters from the middle of the screen (or from
 * `origin`): the milestone moment. Nothing at all with reduced motion.
 * @param {HTMLElement} layer
 * @param {Element | null} [origin]
 */
export function celebrate(layer, origin = null) {
  if (reduceMotion()) return;
  const box = origin?.getBoundingClientRect();
  const x = box ? box.left + box.width / 2 : window.innerWidth / 2;
  const y = box ? box.top + box.height / 2 : window.innerHeight / 3;
  for (let i = 0; i < 36; i++) {
    const piece = h("span", { class: `confetto confetto-${i % 3}`, "aria-hidden": "true", text: GLYPHS[Math.floor(Math.random() * GLYPHS.length)] });
    layer.append(piece);
    const angle = Math.random() * Math.PI * 2;
    const distance = 80 + Math.random() * 160;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance - 30;
    const animation = piece.animate(
      [
        { transform: `translate(${x}px, ${y}px) scale(0.6)`, opacity: 1 },
        { transform: `translate(${x + dx * 0.7}px, ${y + dy * 0.7}px) scale(1.1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${x + dx}px, ${y + dy + 60}px) scale(1)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 500, easing: "cubic-bezier(.2,.6,.4,1)", fill: "forwards" },
    );
    animation.onfinish = () => piece.remove();
  }
}
