/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// Service worker: the app works offline after the first visit.
// - The app shell is precached on install, so the first visit is enough.
// - Requests are network-first: a running local server always wins, and the
//   cache answers when the server is off.
// - Only same-origin GET requests are handled. Files you hash never reach this
//   worker: they are read by the page itself and are not stored anywhere.
/* eslint-env serviceworker */

// Bump when the app's files change, so an old shell is replaced. Equal to
// package.json's version (tests/unit/hygiene.test.js checks).
const VERSION = "0.2.0";
const CACHE = `sigil-shell-${VERSION}`;

// PRECACHE-START (tests/unit/hygiene.test.js checks this matches the files on disk)
const PRECACHE = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "fonts/share-tech-mono-latin-400-normal.woff2",
  "fonts/fira-code-latin-400-normal.woff2",
  "fonts/fira-code-latin-500-normal.woff2",
  "src/ui/styles.css",
  "src/app/app.js",
  "src/app/history-store.js",
  "src/app/main.js",
  "src/app/prefs.js",
  "src/app/theme.js",
  "src/app/version.js",
  "src/hash/algorithms.js",
  "src/hash/blocks.js",
  "src/hash/checksum-file.js",
  "src/hash/compare.js",
  "src/hash/constants.js",
  "src/hash/file-hash.js",
  "src/hash/hasher.js",
  "src/hash/history.js",
  "src/hash/md5.js",
  "src/hash/sha1.js",
  "src/hash/sha256.js",
  "src/hash/sha512.js",
  "src/ui/algorithm-select.js",
  "src/ui/checksums-view.js",
  "src/ui/compare-field.js",
  "src/ui/dom.js",
  "src/ui/drop.js",
  "src/ui/files-view.js",
  "src/ui/format.js",
  "src/ui/hash-line.js",
  "src/ui/history-view.js",
  "src/ui/icons.js",
  "src/ui/motion.js",
  "src/ui/sound.js",
  "src/ui/tabs.js",
  "src/ui/text-view.js",
];
// PRECACHE-END

self.addEventListener("install", (event) => {
  const scope = self.registration.scope;
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((path) => new URL(path, scope).href)))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith("sigil-") && name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) return cached;
        if (request.mode === "navigate") {
          const shell = await caches.match(new URL("index.html", self.registration.scope).href);
          if (shell) return shell;
        }
        return new Response("Sigil is offline, and this page hasn't been saved yet.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }),
  );
});
