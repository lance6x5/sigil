/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Tabs with the ARIA pattern: arrow keys move between them, Home and End jump
// to the ends. Switching uses the View Transitions API where the browser has
// it, and a plain swap where it doesn't (or when motion is reduced).
import { reduceMotion } from "./motion.js";

/**
 * @typedef {object} Section
 * @property {HTMLButtonElement} tab
 * @property {HTMLElement} panel
 */

/**
 * @param {Section[]} sections
 * @param {(index: number) => void} [onSelect]
 */
export function setupTabs(sections, onSelect) {
  /**
   * @param {number} index
   * @param {boolean} focus
   */
  function select(index, focus) {
    const apply = () => {
      sections.forEach((s, i) => {
        const on = i === index;
        s.tab.setAttribute("aria-selected", String(on));
        s.tab.tabIndex = on ? 0 : -1;
        s.panel.hidden = !on;
      });
      onSelect?.(index);
    };
    if (document.startViewTransition && !reduceMotion()) {
      document.startViewTransition(apply);
    } else {
      apply();
    }
    if (focus) sections[index].tab.focus();
  }

  sections.forEach((section, i) => {
    section.tab.addEventListener("click", () => select(i, false));
    section.tab.addEventListener("keydown", (event) => {
      const n = sections.length;
      /** @type {number | null} */
      let next = null;
      if (event.key === "ArrowRight") next = (i + 1) % n;
      else if (event.key === "ArrowLeft") next = (i - 1 + n) % n;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = n - 1;
      if (next === null) return;
      event.preventDefault();
      select(next, true);
    });
  });
  return { select };
}
