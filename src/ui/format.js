/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Human-readable sizes and times.

/**
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

/**
 * @param {string} iso
 * @returns {string}
 */
export function formatTime(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
}

/**
 * A hash shortened for lists: the first and last characters.
 * @param {string} hex
 * @returns {string}
 */
export function shortHash(hex) {
  return hex.length <= 20 ? hex : `${hex.slice(0, 12)}…${hex.slice(-8)}`;
}
