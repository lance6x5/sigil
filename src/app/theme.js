/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Light and dark themes. The saved choice wins; otherwise the device's own
// preference (prefers-color-scheme) decides.

/** @typedef {"light" | "dark"} Theme */

/**
 * @param {Theme | "system"} preference
 * @param {boolean} systemPrefersDark
 * @returns {Theme}
 */
export function resolveTheme(preference, systemPrefersDark) {
  if (preference === "light" || preference === "dark") return preference;
  return systemPrefersDark ? "dark" : "light";
}

/**
 * The theme the toggle switches to.
 * @param {Theme} current
 * @returns {Theme}
 */
export function oppositeTheme(current) {
  return current === "dark" ? "light" : "dark";
}
