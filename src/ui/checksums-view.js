/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The Checksums tab: take a checksum file (SHA256SUMS and friends), add the
// files it lists, and see which ones match.
import { compareHashes } from "../hash/compare.js";
import { baseName, parseChecksumFile } from "../hash/checksum-file.js";
import { algorithmById } from "../hash/algorithms.js";
import { hashBlob } from "../hash/file-hash.js";
import { bindDropZone } from "./drop.js";
import { byId, h, notify } from "./dom.js";
import { diffStrip } from "./compare-field.js";
import { formatBytes, shortHash } from "./format.js";
import { markIcon } from "./icons.js";
import { countUp } from "./motion.js";

/** @typedef {import("../app/app.js").App} App */
/** @typedef {import("../hash/checksum-file.js").ChecksumEntry} ChecksumEntry */
/** @typedef {"match" | "mismatch" | "missing"} Status */
/** @typedef {{ entry: ChecksumEntry, status: Status, actual: string | null }} Outcome */

/**
 * @param {App} app
 */
export function mountChecksumView(app) {
  const sumsInput = /** @type {HTMLInputElement} */ (byId("sums-file-input"));
  const sumsText = /** @type {HTMLTextAreaElement} */ (byId("sums-text"));
  const sumsLoaded = byId("sums-loaded");
  const filesInput = /** @type {HTMLInputElement} */ (byId("sums-files-input"));
  const filesNote = byId("sums-files-note");
  const problems = byId("sums-problems");
  const summary = byId("sums-summary");
  const arc = byId("sums-ring-arc");
  const matchesEl = byId("sums-matches");
  const totalEl = byId("sums-total");
  const legendCounts = {
    match: byId("sums-legend-match"),
    mismatch: byId("sums-legend-mismatch"),
    missing: byId("sums-legend-missing"),
  };
  const list = byId("sums-list");
  const empty = byId("sums-empty");
  const saveButton = /** @type {HTMLButtonElement} */ (byId("sums-save"));
  const clearButton = /** @type {HTMLButtonElement} */ (byId("sums-clear"));

  /** @type {File[]} */
  let files = [];
  /** @type {Outcome[]} */
  let outcomes = [];
  let token = 0;
  let timer = 0;
  let celebratedFor = "";

  sumsInput.addEventListener("change", () => {
    const file = sumsInput.files?.[0];
    sumsInput.value = "";
    if (file) void loadChecksumFile(file);
  });
  byId("sums-file-pick").addEventListener("click", () => sumsInput.click());
  bindDropZone(byId("sums-drop"), (dropped) => {
    if (dropped[0]) void loadChecksumFile(dropped[0]);
  });
  sumsText.addEventListener("input", () => {
    sumsLoaded.textContent = "";
    schedule();
  });

  filesInput.addEventListener("change", () => {
    addFiles(Array.from(filesInput.files ?? []));
    filesInput.value = "";
  });
  bindDropZone(byId("sums-files-drop"), addFiles);
  byId("sums-files-pick").addEventListener("click", () => filesInput.click());
  clearButton.addEventListener("click", () => {
    files = [];
    updateFilesNote();
    schedule();
  });
  saveButton.addEventListener("click", saveOutcomes);

  /** @param {File} file */
  async function loadChecksumFile(file) {
    try {
      sumsText.value = await file.text();
      sumsLoaded.textContent = `Loaded ${file.name}`;
      schedule();
    } catch {
      notify(`Couldn't read ${file.name}. Try choosing it again.`);
    }
  }

  /** @param {File[]} chosen */
  function addFiles(chosen) {
    for (const file of chosen) {
      if (!files.some((f) => f.name === file.name && f.size === file.size)) files.push(file);
    }
    updateFilesNote();
    schedule();
  }

  function updateFilesNote() {
    const n = files.length;
    filesNote.textContent =
      n === 0
        ? "No files chosen yet. Add the files the checksum file lists; names must match."
        : `${n} file${n === 1 ? "" : "s"} chosen (${formatBytes(files.reduce((sum, f) => sum + f.size, 0))}).`;
    clearButton.disabled = n === 0;
  }
  updateFilesNote();

  function schedule() {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void run(), 150);
  }

  /** @param {string} name */
  function findFile(name) {
    const wanted = baseName(name);
    return files.find((f) => f.name === wanted) ?? files.find((f) => f.name.toLowerCase() === wanted.toLowerCase());
  }

  async function run() {
    const mine = ++token;
    const text = sumsText.value;
    const parsed = parseChecksumFile(text);
    renderProblems(parsed.problems.map((p) => `Line ${p.line}: ${p.reason} (${p.text})`));
    saveButton.disabled = true;
    outcomes = [];

    if (parsed.entries.length === 0) {
      list.replaceChildren();
      summary.hidden = true;
      empty.hidden = false;
      empty.textContent = text.trim()
        ? "No checksum lines found yet. Each line should be a hash, a space, and a file name."
        : "Choose a checksum file, or paste its lines. The files it lists are then checked here.";
      return;
    }
    empty.hidden = true;
    summary.hidden = false;

    const rows = parsed.entries.map((entry, index) => ({ entry, file: findFile(entry.name), row: makeRow(entry, index) }));
    list.replaceChildren(...rows.map((r) => r.row.element));
    /** @type {Map<File, Map<string, Promise<string>>>} */
    const cache = new Map();
    let matches = 0;
    let mismatches = 0;
    let missing = 0;
    tally(0, 0, 0, rows.length);

    for (const { entry, file, row } of rows) {
      if (mine !== token) return;
      if (!file) {
        row.setStatus("missing", "File not chosen", markIcon("missing"));
        row.detail.append(h("p", { class: "hint", text: `Add ${baseName(entry.name)} to check this line.` }));
        outcomes.push({ entry, status: "missing", actual: null });
        missing++;
        tally(matches, mismatches, missing, rows.length);
        continue;
      }
      row.setStatus("hashing", "Hashing…", null);
      row.progress.hidden = false;
      const actual = await cachedHash(file, entry.algorithm, cache, (p) => row.setProgress(p));
      if (mine !== token) return;
      row.progress.hidden = true;
      if (actual === null) {
        row.setStatus("missing", "Couldn't read this file", markIcon("missing"));
        outcomes.push({ entry, status: "missing", actual: null });
        missing++;
      } else {
        const r = compareHashes(actual, entry.expected);
        if (r.status === "match") {
          row.setStatus("match", "Matches", markIcon("match"));
          matches++;
          outcomes.push({ entry, status: "match", actual });
        } else {
          row.setStatus("mismatch", "Does not match", markIcon("mismatch"));
          row.detail.replaceChildren(diffStrip(r));
          mismatches++;
          outcomes.push({ entry, status: "mismatch", actual });
        }
      }
      tally(matches, mismatches, missing, rows.length);
    }
    if (mine !== token) return;

    saveButton.disabled = !outcomes.some((o) => o.actual !== null);
    saveButton.textContent = "Save results to history";
    if (matches > 0 && mismatches === 0 && missing === 0 && celebratedFor !== text) {
      celebratedFor = text;
      app.milestone(summary);
    }
  }

  /**
   * @param {ChecksumEntry} entry
   * @param {number} index
   */
  function makeRow(entry, index) {
    const alg = algorithmById(entry.algorithm);
    const chip = h("span", { class: "chip" });
    const bar = h("span", { class: "progress-bar" });
    const progress = h("div", { class: "progress", role: "progressbar", "aria-label": `Hashing ${entry.name}`, hidden: true }, bar);
    const detail = h("div", { class: "row-detail" });
    const element = h(
      "li",
      { class: "card result-card" },
      h(
        "header",
        { class: "card-head" },
        h(
          "div",
          { class: "card-title" },
          h("h3", { class: "file-name", text: entry.name }),
          h("p", { class: "meta" }, `Line ${entry.line} · ${alg.label} · expected `, h("code", { class: "mono", text: shortHash(entry.expected) })),
        ),
        chip,
      ),
      progress,
      detail,
    );
    element.style.setProperty("--i", String(Math.min(index, 10)));
    return {
      element,
      detail,
      progress,
      /**
       * @param {string} kind
       * @param {string} text
       * @param {SVGElement | null} icon
       */
      setStatus(kind, text, icon) {
        chip.className = `chip chip-${kind}`;
        chip.replaceChildren(...(icon ? [icon] : []), h("span", { text }));
        element.classList.toggle("is-hashing", kind === "hashing");
      },
      /** @param {number} fraction */
      setProgress(fraction) {
        bar.style.setProperty("--p", String(fraction));
      },
    };
  }

  /**
   * @param {number} matches
   * @param {number} mismatches
   * @param {number} missing
   * @param {number} total
   */
  function tally(matches, mismatches, missing, total) {
    countUp(matchesEl, matches);
    countUp(legendCounts.match, matches);
    countUp(legendCounts.mismatch, mismatches);
    countUp(legendCounts.missing, missing);
    totalEl.textContent = String(total);
    const fraction = total === 0 ? 0 : matches / total;
    arc.style.strokeDashoffset = String(100 - fraction * 100);
  }

  /** @param {string[]} lines */
  function renderProblems(lines) {
    problems.replaceChildren(...lines.map((text) => h("li", { text })));
    problems.hidden = lines.length === 0;
  }

  /**
   * The computed hash of a file with one algorithm, computed once per run.
   * @param {File} file
   * @param {import("../hash/algorithms.js").AlgorithmId} id
   * @param {Map<File, Map<string, Promise<string>>>} cache
   * @param {(fraction: number) => void} onProgress
   * @returns {Promise<string | null>} Null when the file can't be read.
   */
  function cachedHash(file, id, cache, onProgress) {
    let perFile = cache.get(file);
    if (!perFile) {
      perFile = new Map();
      cache.set(file, perFile);
    }
    let pending = perFile.get(id);
    if (!pending) {
      pending = hashBlob(file, id, { onProgress });
      perFile.set(id, pending);
    }
    return pending.then(
      (hex) => hex,
      () => null,
    );
  }

  function saveOutcomes() {
    let saved = 0;
    for (const o of outcomes) {
      if (o.actual === null) continue;
      app.history.add({
        kind: "checksum",
        name: baseName(o.entry.name),
        algorithm: o.entry.algorithm,
        hash: o.actual,
        result: o.status === "missing" ? null : o.status,
      });
      saved++;
    }
    saveButton.disabled = true;
    saveButton.textContent = "Saved to history";
    notify(`Saved ${saved} check${saved === 1 ? "" : "s"} to history.`);
  }
}
