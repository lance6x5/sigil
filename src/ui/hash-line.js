/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// A computed hash on screen: revealed character by character, with a Copy button.
import { h, notify } from "./dom.js";
import { revealText } from "./motion.js";

export function createHashLine() {
  const code = h("code", { class: "hash mono" });
  const copy = h("button", { type: "button", class: "btn ghost small", text: "Copy" });
  let current = "";
  copy.addEventListener("click", async () => {
    if (!current) return;
    try {
      await navigator.clipboard.writeText(current);
      copy.textContent = "Copied";
      notify("Hash copied to the clipboard.");
    } catch {
      notify("Couldn't copy from here. Select the hash and copy it by hand.");
    }
    window.setTimeout(() => {
      copy.textContent = "Copy";
    }, 1600);
  });
  const element = h("div", { class: "hash-line", hidden: true }, code, copy);
  return {
    element,
    /**
     * @param {string} hex
     * @returns {Promise<void>} Resolves when the reveal has finished.
     */
    show(hex) {
      current = hex;
      element.hidden = false;
      return revealText(code, hex);
    },
    clear() {
      current = "";
      element.hidden = true;
      code.textContent = "";
    },
  };
}
