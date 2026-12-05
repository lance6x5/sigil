/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The History tab: recent checks, newest first. Only names and hashes are here.
import { algorithmById } from "../hash/algorithms.js";
import { byId, h, notify } from "./dom.js";
import { formatTime } from "./format.js";
import { markIcon } from "./icons.js";
import { countUp } from "./motion.js";

/** @typedef {import("../app/app.js").App} App */
/** @typedef {import("../hash/history.js").HistoryEntry} HistoryEntry */

/** @type {Record<HistoryEntry["kind"], string>} */
const KIND_LABELS = { file: "File", text: "Text", checksum: "Checksum file" };

/**
 * @param {App} app
 */
export function mountHistoryView(app) {
  const list = byId("history-list");
  const empty = byId("history-empty");
  const total = byId("history-total");
  const badge = byId("history-badge");
  const clear = /** @type {HTMLButtonElement} */ (byId("history-clear"));

  clear.addEventListener("click", () => {
    if (!window.confirm("Clear the whole history on this device? This can't be undone.")) return;
    app.history.clear();
    notify("History cleared.");
  });
  app.history.subscribe(render);
  render();

  function render() {
    const entries = app.history.list();
    countUp(total, entries.length);
    badge.textContent = String(entries.length);
    clear.disabled = entries.length === 0;
    empty.hidden = entries.length > 0;
    list.replaceChildren(...entries.map((entry, i) => entryCard(entry, i)));
  }

  /**
   * @param {HistoryEntry} entry
   * @param {number} index
   */
  function entryCard(entry, index) {
    const alg = algorithmById(entry.algorithm);
    /** @type {["match" | "mismatch" | "missing", string]} */
    const [kind, text] =
      entry.result === "match"
        ? ["match", "Matches the expected value"]
        : entry.result === "mismatch"
          ? ["mismatch", "Did not match"]
          : ["missing", "Not compared"];
    const remove = h("button", { type: "button", class: "btn ghost small", "aria-label": `Remove ${entry.name} from history`, text: "Remove" });
    remove.addEventListener("click", () => app.history.remove(entry.id));
    const element = h(
      "li",
      { class: "card history-card" },
      h(
        "div",
        { class: "card-title" },
        h("p", { class: "meta", text: `${KIND_LABELS[entry.kind]} · ${alg.label} · ${formatTime(entry.at)}` }),
        h("h3", { class: "file-name", text: entry.name }),
        h("code", { class: "hash mono", text: entry.hash }),
      ),
      h("div", { class: "history-actions" }, h("span", { class: `chip chip-${kind}` }, markIcon(kind), h("span", { text })), remove),
    );
    element.style.setProperty("--i", String(Math.min(index, 10)));
    return element;
  }
}
