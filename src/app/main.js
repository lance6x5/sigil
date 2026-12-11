/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Start-up: wires the theme, sound toggle, tabs and views together.
import { byId, notify } from "../ui/dom.js";
import { mountChecksumView } from "../ui/checksums-view.js";
import { mountFilesView } from "../ui/files-view.js";
import { mountHistoryView } from "../ui/history-view.js";
import { playChime } from "../ui/sound.js";
import { setupTabs } from "../ui/tabs.js";
import { mountTextView } from "../ui/text-view.js";
import { createApp } from "./app.js";
import { PREF_KEYS, readChoice, writeChoice } from "./prefs.js";
import { oppositeTheme, resolveTheme } from "./theme.js";
import { VERSION } from "./version.js";

/** @returns {Storage | null} */
function safeStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** @param {Storage | null} storage */
function setupTheme(storage) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const toggle = byId("theme-toggle");
  const meta = document.querySelector('meta[name="theme-color"]');
  let preference = readChoice(storage, PREF_KEYS.theme, ["light", "dark", "system"], "system");
  let theme = resolveTheme(preference, media.matches);

  const apply = () => {
    document.documentElement.dataset.theme = theme;
    toggle.setAttribute("aria-pressed", String(theme === "dark"));
    meta?.setAttribute("content", theme === "dark" ? "#0D0A05" : "#F3EEDF");
  };
  toggle.addEventListener("click", () => {
    theme = oppositeTheme(theme);
    preference = theme;
    writeChoice(storage, PREF_KEYS.theme, theme);
    apply();
  });
  media.addEventListener("change", () => {
    if (preference !== "system") return;
    theme = resolveTheme("system", media.matches);
    apply();
  });
  apply();
}

/** @param {ReturnType<typeof createApp>} app */
function setupSound(app) {
  const toggle = byId("sound-toggle");
  const label = byId("sound-label");
  const sync = () => {
    const on = app.soundOn();
    toggle.setAttribute("aria-pressed", String(on));
    label.textContent = on ? "Chime: on" : "Chime: off";
  };
  toggle.addEventListener("click", () => {
    app.setSound(!app.soundOn());
    sync();
    // A short preview, so the choice can be heard straight away.
    if (app.soundOn()) playChime();
  });
  sync();
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  const register = () => {
    navigator.serviceWorker.register("sw.js").catch(() => {
      // Without it the app still works online; it just won't open offline.
    });
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}

function boot() {
  document.getElementById("boot-error")?.remove();
  byId("app-version").textContent = `Version ${VERSION}`;
  const storage = safeStorage();
  const app = createApp(storage);

  setupTheme(storage);
  setupSound(app);
  setupTabs(
    [
      { tab: /** @type {HTMLButtonElement} */ (byId("tab-files")), panel: byId("panel-files") },
      { tab: /** @type {HTMLButtonElement} */ (byId("tab-text")), panel: byId("panel-text") },
      { tab: /** @type {HTMLButtonElement} */ (byId("tab-sums")), panel: byId("panel-sums") },
      { tab: /** @type {HTMLButtonElement} */ (byId("tab-history")), panel: byId("panel-history") },
    ],
  );
  mountFilesView(app);
  mountTextView(app);
  mountChecksumView(app);
  mountHistoryView(app);
  window.addEventListener("unhandledrejection", () => notify("Something went wrong. Nothing was lost; try that again."));
  registerServiceWorker();
  document.documentElement.dataset.ready = "1";
}

boot();
