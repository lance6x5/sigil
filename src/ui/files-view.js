/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The Files tab: hash files one after another (drop them in or choose them),
// then optionally check each against an expected value.
import { algorithmById } from "../hash/algorithms.js";
import { verdictFor } from "../hash/compare.js";
import { hashBlob } from "../hash/file-hash.js";
import { bindAlgorithmSelect } from "./algorithm-select.js";
import { bindDropZone } from "./drop.js";
import { byId, h, notify } from "./dom.js";
import { createCompareField } from "./compare-field.js";
import { formatBytes } from "./format.js";
import { closeIcon } from "./icons.js";
import { createHashLine } from "./hash-line.js";
import { countUp, reduceMotion } from "./motion.js";

/** @typedef {import("../app/app.js").App} App */
/** @typedef {import("../hash/compare.js").Comparison} Comparison */

/**
 * @param {App} app
 */
export function mountFilesView(app) {
  const drop = byId("files-drop");
  const input = /** @type {HTMLInputElement} */ (byId("files-input"));
  const list = byId("files-list");
  const empty = byId("files-empty");
  const countEl = byId("files-count");
  bindAlgorithmSelect(app, byId("files-algo"), byId("files-algo-note"));

  let hashedCount = 0;
  let running = false;
  /** @type {{ file: File, card: ReturnType<typeof createCard> }[]} */
  const queue = [];

  byId("files-pick").addEventListener("click", () => input.click());
  input.addEventListener("change", () => {
    addFiles(Array.from(input.files ?? []));
    input.value = "";
  });
  bindDropZone(drop, (dropped) => addFiles(dropped));

  function updateEmpty() {
    empty.hidden = list.children.length > 0;
  }

  /** @param {File[]} files */
  function addFiles(files) {
    if (files.length === 0) return;
    for (const file of files) {
      const card = createCard(file);
      list.append(card.element);
      queue.push({ file, card });
    }
    updateEmpty();
    void run();
  }

  async function run() {
    if (running) return;
    running = true;
    try {
      while (queue.length > 0) {
        const job = queue.shift();
        if (job && !job.card.removed) await process(job.file, job.card);
      }
    } finally {
      running = false;
    }
  }

  /**
   * @param {File} file
   * @param {ReturnType<typeof createCard>} card
   */
  async function process(file, card) {
    const id = app.getAlgorithm();
    card.start(id);
    try {
      const hex = await hashBlob(file, id, { signal: card.controller.signal, onProgress: (p) => card.progress(p) });
      if (card.removed) return;
      card.historyId = app.history.add({ kind: "file", name: file.name, algorithm: id, hash: hex, result: null });
      card.done(hex);
      hashedCount++;
      countUp(countEl, hashedCount);
    } catch (err) {
      if (card.removed) return;
      card.fail(explain(err, file.name));
    }
  }

  /**
   * @param {File} file
   */
  function createCard(file) {
    const controller = new AbortController();
    const meta = h("p", { class: "meta", text: formatBytes(file.size) });
    const legacy = h("span", { class: "badge badge-legacy", text: "Legacy: not for security", hidden: true });
    const remove = h("button", { type: "button", class: "icon-btn", "aria-label": `Remove ${file.name}` }, closeIcon());
    const bar = h("span", { class: "progress-bar" });
    const progress = h(
      "div",
      { class: "progress", role: "progressbar", "aria-label": `Hashing ${file.name}`, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": 0, hidden: true },
      bar,
    );
    const skeleton = h("div", { class: "skeleton", "aria-hidden": "true", hidden: true });
    const hashLine = createHashLine();
    const error = h("p", { class: "error-text", role: "alert", hidden: true });
    const element = h(
      "li",
      { class: "card result-card" },
      h("header", { class: "card-head" }, h("div", { class: "card-title" }, h("h3", { class: "file-name", text: file.name }), meta, legacy), remove),
      progress,
      skeleton,
      hashLine.element,
      error,
    );
    element.style.setProperty("--i", String(Math.min(list.children.length, 10)));

    const compare = createCompareField({
      onResult: (r) => onCompare(r),
    });
    compare.element.hidden = true;
    element.insertBefore(compare.element, error);

    const card = {
      element,
      controller,
      removed: false,
      /** @type {string | null} */
      historyId: null,
      /** @param {string} id */
      start(id) {
        const alg = algorithmById(id);
        meta.textContent = `${formatBytes(file.size)} · ${alg.label}`;
        legacy.hidden = !alg.legacy;
        element.classList.add("is-hashing");
        progress.hidden = false;
        progress.setAttribute("aria-valuenow", "0");
        bar.style.setProperty("--p", "0");
        skeleton.hidden = false;
        hashLine.clear();
        compare.element.hidden = true;
        error.hidden = true;
      },
      /** @param {number} fraction */
      progress(fraction) {
        progress.setAttribute("aria-valuenow", String(Math.round(fraction * 100)));
        bar.style.setProperty("--p", String(fraction));
      },
      /** @param {string} hex */
      done(hex) {
        element.classList.remove("is-hashing");
        progress.hidden = true;
        skeleton.hidden = true;
        void hashLine.show(hex);
        compare.element.hidden = false;
        compare.setActual(hex);
      },
      /** @param {string} message */
      fail(message) {
        element.classList.remove("is-hashing");
        progress.hidden = true;
        skeleton.hidden = true;
        error.textContent = message;
        error.hidden = false;
      },
    };

    remove.addEventListener("click", () => {
      card.removed = true;
      controller.abort();
      const finish = () => {
        element.remove();
        updateEmpty();
      };
      if (reduceMotion()) {
        finish();
      } else {
        const animation = element.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.96)" }], {
          duration: 180,
          easing: "ease-in",
        });
        animation.onfinish = finish;
      }
      notify(`Removed ${file.name}.`);
    });

    /** @param {Comparison} r */
    function onCompare(r) {
      if (card.historyId) app.history.update(card.historyId, { result: verdictFor(r.status) });
      if (r.status === "match" && app.firstMatchNow()) app.milestone(element);
    }

    return card;
  }
}

/**
 * A friendly sentence for why a file couldn't be hashed.
 * @param {unknown} err
 * @param {string} name
 * @returns {string}
 */
export function explain(err, name) {
  if (err instanceof DOMException && err.name === "NotFoundError") {
    return `"${name}" can't be found any more. It may have been moved or deleted. Choose it again.`;
  }
  if (err instanceof DOMException && err.name === "NotReadableError") {
    return `"${name}" couldn't be read. Another program may be using it. Close that program and choose it again.`;
  }
  if (err instanceof Error && /changed while/.test(err.message)) {
    return `"${name}" changed while it was being read. Choose it again.`;
  }
  return `Something went wrong while hashing "${name}". Try choosing it again.`;
}
