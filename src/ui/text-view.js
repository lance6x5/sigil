/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The Text tab: type or paste text and see its hash straight away.
import { verdictFor } from "../hash/compare.js";
import { hashText } from "../hash/file-hash.js";
import { bindAlgorithmSelect } from "./algorithm-select.js";
import { byId, notify } from "./dom.js";
import { createCompareField } from "./compare-field.js";
import { createHashLine } from "./hash-line.js";

/** @typedef {import("../app/app.js").App} App */
/** @typedef {import("../hash/compare.js").Comparison} Comparison */

/**
 * @param {App} app
 */
export function mountTextView(app) {
  const input = /** @type {HTMLTextAreaElement} */ (byId("text-input"));
  const count = byId("text-count");
  const empty = byId("text-empty");
  const result = byId("text-result");
  const saveButton = /** @type {HTMLButtonElement} */ (byId("text-save"));
  bindAlgorithmSelect(app, byId("text-algo"), byId("text-algo-note"));

  const hashLine = createHashLine();
  const compare = createCompareField({ onResult: (r) => onCompare(r) });
  compare.element.hidden = true;
  result.append(hashLine.element, compare.element);

  let token = 0;
  let timer = 0;
  /** @type {{ hex: string, id: import("../hash/algorithms.js").AlgorithmId, name: string } | null} */
  let current = null;
  /** @type {string | null} */
  let savedId = null;
  /** @type {Comparison["status"]} */
  let lastStatus = "empty";

  input.addEventListener("input", schedule);
  app.onAlgorithmChange(schedule);

  function schedule() {
    window.clearTimeout(timer);
    timer = window.setTimeout(recompute, 120);
  }

  function recompute() {
    const text = input.value;
    const mine = ++token;
    const chars = [...text].length;
    count.textContent = `${chars.toLocaleString()} character${chars === 1 ? "" : "s"}`;
    savedId = null;
    saveButton.disabled = true;
    saveButton.textContent = "Save to history";
    if (text === "") {
      current = null;
      hashLine.clear();
      compare.element.hidden = true;
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    const id = app.getAlgorithm();
    hashText(text, id).then(
      (hex) => {
        if (mine !== token) return;
        current = { hex, id, name: `Text (${chars.toLocaleString()} characters)` };
        void hashLine.show(hex);
        compare.element.hidden = false;
        compare.setActual(hex);
        saveButton.disabled = false;
      },
      () => {
        if (mine === token) notify("Couldn't hash this text. Try again.");
      },
    );
  }

  saveButton.addEventListener("click", () => {
    if (!current) return;
    savedId = app.history.add({
      kind: "text",
      name: current.name,
      algorithm: current.id,
      hash: current.hex,
      result: verdictFor(lastStatus),
    });
    saveButton.disabled = true;
    saveButton.textContent = "Saved to history";
    notify("Saved to history. Only the hash is kept, not the text.");
  });

  /** @param {Comparison} r */
  function onCompare(r) {
    lastStatus = r.status;
    if (savedId) app.history.update(savedId, { result: verdictFor(r.status) });
    if (r.status === "match" && app.firstMatchNow()) app.milestone(result);
  }
}
