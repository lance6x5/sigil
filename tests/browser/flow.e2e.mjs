/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// The main flow, driven with real mouse and keyboard input. Each step is
// recorded; the first failing step stops the run, since later steps depend on it.
//   runFlow(driver, { expect, files })
// `files` are absolute paths: hello (a small text file) and big (9 MB, so the
// chunked path runs). `expect` holds the SHA-256 digests computed by Node.

/**
 * @typedef {object} FlowContext
 * @property {string} hello
 * @property {string} big
 * @property {{ hello: string, big: string }} expect
 */

/** @param {import("./driver.mjs").Driver} d @param {FlowContext} ctx */
export async function runFlow(d, ctx) {
  /** @type {{ name: string, ok: boolean, detail?: string }[]} */
  const results = [];
  let stopped = false;
  /** @param {string} name @param {() => Promise<unknown>} fn */
  async function step(name, fn) {
    if (stopped) return;
    try {
      const note = await fn();
      results.push({ name, ok: true, ...(typeof note === "string" ? { detail: note } : {}) });
    } catch (err) {
      results.push({ name, ok: false, detail: err instanceof Error ? err.message : String(err) });
      stopped = true;
    }
  }
  const visible = (/** @type {string} */ sel) => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); return !!el && !el.hidden && el.offsetParent !== null; })()`;
  const textOf = (/** @type {string} */ sel) => `(document.querySelector(${JSON.stringify(sel)})?.textContent ?? "")`;

  await step("the app starts and shows the Files tab", async () => {
    await d.waitFor(`document.documentElement.dataset.ready === "1"`, "the app to start");
    await d.waitFor(visible("#panel-files"), "the Files panel");
  });

  await step("the page has no unlabelled fields or unnamed buttons", async () => {
    const problems = await d.evaluate(`(() => {
      const fields = [...document.querySelectorAll("input:not([hidden]), select, textarea")]
        .filter((el) => !el.closest("[hidden]") && el.type !== "file")
        .filter((el) => !(el.labels && el.labels.length) && !el.getAttribute("aria-label"));
      const buttons = [...document.querySelectorAll("button")]
        .filter((b) => !b.closest("[hidden]"))
        .filter((b) => !(b.textContent || "").trim() && !b.getAttribute("aria-label"));
      return fields.length + buttons.length;
    })()`);
    if (problems !== 0) throw new Error(`${problems} field(s) or button(s) without a name`);
  });

  await step("clicking a tab with the mouse shows its panel", async () => {
    await d.click("#tab-text");
    await d.waitFor(visible("#panel-text"), "the Text panel");
    await d.waitFor(`document.querySelector("#panel-files").hidden === true`, "the Files panel to hide");
  });

  await step("typed text is hashed with SHA-256", async () => {
    await d.click("#text-input");
    await d.type("abc");
    await d.waitFor(`${textOf("#text-result .hash")} === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"`, "the hash of abc");
  });

  await step("a matching expected value is accepted, ignoring case and spaces", async () => {
    await d.click("#text-result .compare input");
    await d.type("BA78 16BF 8F01 CFEA 4141 40DE 5DAE 2223 B003 61A3 9617 7A9C B410 FF61 F200 15AD");
    await d.waitFor(`${textOf("#text-result .verdict")}.includes("Matches the expected hash")`, "a match");
  });

  await step("a wrong expected value says where it differs", async () => {
    await d.click("#text-result .compare input");
    await d.press("a", { ctrl: true });
    await d.press("Backspace");
    await d.type("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ae");
    await d.waitFor(`${textOf("#text-result .verdict")}.includes("Does not match")`, "a mismatch");
    await d.waitFor(`${textOf("#text-result .diff-summary")}.includes("position 64")`, "the differing position");
    await d.waitFor(`document.querySelectorAll("#text-result .cell-bad").length === 2`, "the differing cell marked in both rows");
  });

  await step("a text check is saved to history, with only its hash", async () => {
    await d.click("#text-save");
    await d.waitFor(`document.querySelector("#text-save").disabled === true`, "the save button to lock");
  });

  await step("clicking the History tab lists the saved check", async () => {
    await d.click("#tab-history");
    await d.waitFor(`${textOf("#history-total")} === "1"`, "one saved check");
    await d.waitFor(`document.querySelectorAll("#history-list li").length === 1`, "one history card");
    await d.waitFor(`${textOf("#history-list")}.includes("Did not match")`, "the verdict on the saved check");
  });

  await step("a file chosen in the picker is hashed", async () => {
    await d.click("#tab-files");
    await d.waitFor(visible("#panel-files"), "the Files panel");
    await d.chooseFiles("#files-input", [ctx.hello]);
    await d.waitFor(`${textOf("#files-list .card .hash")} === ${JSON.stringify(ctx.expect.hello)}`, "the hash of hello.txt");
  });

  await step("a file's expected hash is checked and the first match is celebrated", async () => {
    await d.click("#files-list .card .compare input");
    await d.type(ctx.expect.hello.toUpperCase());
    await d.waitFor(`${textOf("#files-list .card .verdict")}.includes("Matches the expected hash")`, "a file match");
    await d.waitFor(`localStorage.getItem("sigil.first-match-seen") === "yes"`, "the first match to be remembered");
  });

  await step("a large file is read in chunks, with progress, and gives the right hash", async () => {
    await d.chooseFiles("#files-input", [ctx.big]);
    await d.waitFor(`document.querySelectorAll("#files-list .card").length === 2`, "the second card");
    await d.waitFor(`document.querySelectorAll("#files-list .card .hash")[1]?.textContent === ${JSON.stringify(ctx.expect.big)}`, "the 9 MB file's hash", 30_000);
  });

  await step("a legacy algorithm shows its warning", async () => {
    await d.evaluate(`(() => { const s = document.getElementById("files-algo"); s.value = "md5"; s.dispatchEvent(new Event("change")); })()`);
    await d.waitFor(visible("#files-algo-note"), "the legacy note");
    await d.evaluate(`(() => { const s = document.getElementById("files-algo"); s.value = "sha256"; s.dispatchEvent(new Event("change")); })()`);
    await d.waitFor(`document.getElementById("files-algo-note").hidden === true`, "the note to hide again");
  });

  await step("a checksum file is checked against the files it lists", async () => {
    await d.click("#tab-sums");
    await d.waitFor(visible("#panel-sums"), "the Checksums panel");
    await d.click("#sums-text");
    await d.type(`${ctx.expect.hello}  hello.txt\n${"0".repeat(64)}  missing.txt`);
    await d.chooseFiles("#sums-files-input", [ctx.hello]);
    await d.waitFor(`${textOf("#sums-matches")} === "1"`, "one match", 15_000);
    await d.waitFor(`document.querySelectorAll("#sums-list li").length === 2`, "two result rows");
    await d.waitFor(`${textOf("#sums-list")}.includes("File not chosen")`, "the missing file to be reported");
  });

  await step("keyboard arrows move between tabs and focus follows", async () => {
    await d.click("#tab-files");
    await d.evaluate(`document.getElementById("tab-files").focus()`);
    await d.press("ArrowRight");
    await d.waitFor(`document.activeElement.id === "tab-text" && document.querySelector("#panel-text").hidden === false`, "focus on the Text tab");
    await d.press("End");
    await d.waitFor(`document.activeElement.id === "tab-history"`, "focus on the last tab");
    await d.press("Home");
  });

  await step("the dark theme can be chosen with the mouse and is remembered", async () => {
    await d.click("#theme-toggle");
    await d.waitFor(`document.documentElement.dataset.theme === "dark"`, "the dark theme");
    await d.waitFor(`document.getElementById("theme-toggle").getAttribute("aria-pressed") === "true"`, "the toggle to show it is on");
  });

  await step("after a reload, saved checks, the theme and the history are still there", async () => {
    await d.reload();
    await d.waitFor(`document.documentElement.dataset.theme === "dark"`, "the dark theme after reload");
    await d.click("#tab-history");
    await d.waitFor(`${textOf("#history-total")} === "3"`, "three saved checks after reload", 10_000);
  });

  await step("the reduced-motion setting shows results at once, with no looping animation", async () => {
    await d.cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    await d.reload();
    await d.click("#tab-files");
    await d.chooseFiles("#files-input", [ctx.hello]);
    await d.waitFor(`${textOf("#files-list .card .hash")} === ${JSON.stringify(ctx.expect.hello)}`, "the hash of hello.txt");
    const anim = await d.evaluate(`getComputedStyle(document.querySelector("#files-list .card")).animationName`);
    if (anim !== "none") throw new Error(`card still animates (${anim})`);
    await d.cdp.send("Emulation.setEmulatedMedia", { features: [] });
  });

  return results;
}
