/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Small DOM helpers. Elements are built with createElement, never from HTML
// strings, and never with style attributes (styles are set through CSSOM).

/**
 * @template {Element} [T=HTMLElement]
 * @param {string} id
 * @returns {T}
 */
export function byId(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return /** @type {T} */ (/** @type {unknown} */ (el));
}

/** @typedef {Node | string | null | undefined | false} Child */

/**
 * @param {string} tag
 * @param {Record<string, unknown> | null} [props]
 *   "text" sets textContent, "on<event>" adds a listener, "class" sets the
 *   class name, "value" sets the property, other keys become attributes
 *   (true means present with no value; false, null and undefined are skipped).
 * @param {Child[]} children
 * @returns {HTMLElement}
 */
export function h(tag, props = null, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === "text") el.textContent = String(value);
      else if (key === "class") el.className = String(value);
      else if (key === "value") /** @type {HTMLInputElement} */ (el).value = String(value);
      else if (key.startsWith("on") && typeof value === "function") el.addEventListener(key.slice(2), /** @type {EventListener} */ (value));
      else if (value === true) el.setAttribute(key, "");
      else el.setAttribute(key, String(value));
    }
  }
  for (const child of children) {
    if (child !== null && child !== undefined && child !== false) el.append(child);
  }
  return el;
}

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * @param {string} tag
 * @param {Record<string, string | number>} attrs
 * @param {SVGElement[]} [children]
 * @returns {SVGElement}
 */
export function svgEl(tag, attrs = {}, children = []) {
  const el = /** @type {SVGElement} */ (document.createElementNS(SVG_NS, tag));
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  el.append(...children);
  return el;
}

let noticeTimer = 0;

/**
 * A short, polite message for the status line at the bottom of the screen.
 * @param {string} message
 */
export function notify(message) {
  const toast = byId("toast");
  toast.textContent = message;
  toast.classList.add("is-shown");
  window.clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => toast.classList.remove("is-shown"), 3800);
}
