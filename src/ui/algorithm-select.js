/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The algorithm menu. One choice is shared by the Files and Text tabs.
import { ALGORITHMS, isAlgorithmId, LEGACY_NOTE, algorithmById } from "../hash/algorithms.js";
import { h } from "./dom.js";

/**
 * @param {import("../app/app.js").App} app
 * @param {HTMLSelectElement} select
 * @param {HTMLElement} note Shown only while a legacy algorithm is selected.
 */
export function bindAlgorithmSelect(app, select, note) {
  select.replaceChildren(...ALGORITHMS.map((a) => h("option", { value: a.id, text: a.label })));
  note.textContent = LEGACY_NOTE;
  const sync = () => {
    select.value = app.getAlgorithm();
    note.hidden = !algorithmById(app.getAlgorithm()).legacy;
  };
  select.addEventListener("change", () => {
    if (isAlgorithmId(select.value)) app.setAlgorithm(select.value);
  });
  app.onAlgorithmChange(sync);
  sync();
}
