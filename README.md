# Sigil: file and text hash checker

Use it online: https://lance6x5.github.io/sigil/

Sigil checks file and text hashes on this device. Drop in one file or many, or type some text, and
see its SHA-256, SHA-384, SHA-512, SHA-1 or MD5 hash. Paste the value a publisher gave you and Sigil
says whether it matches, and exactly which characters differ when it doesn't. It can also read a
checksum file such as `SHA256SUMS` and check every file it lists.

Nothing is uploaded. Files are read in the browser, in chunks for large ones, and are never saved.
The only thing kept is a history of recent checks (file names and hashes), in the browser's local
storage on this device. Clear it from the History tab at any time.

## Features

- **Files**: choose or drop files, many at once. Large files are read in chunks, with progress.
- **Text**: hashed as you type, exactly as typed (a trailing space or line ending changes the hash).
- **Expected hash**: case and spaces don't matter. Differences are shown character by character.
- **Checksum files**: `hash  name` lines (sha256sum, md5sum), `*name` binary lines, and BSD style
  `SHA256 (name) = hash`. Missing files, lines that can't be read and mismatches are each reported.
- **History**: the last 50 checks, names and hashes only.
- **Legacy algorithms**: MD5 and SHA-1 are offered, marked legacy. Both can be forged on purpose, so
  use them only to match an existing value.
- **Themes**: a paper teleprinter printout (light) and an amber phosphor terminal (dark). Follows the
  device's light or dark setting, with a manual toggle that is remembered.
- **Chime**: a soft sound on milestones. Off by default, so it never surprises anyone in a shared room.
- **Offline**: after the first visit, the app works with no connection.

## Run it

- **Windows**: double-click `start.cmd`. It uses Node.js if installed, otherwise the PowerShell server
  built into Windows. Opens http://localhost:5241/.
- **Mac or Linux**: double-click `start.command`, or run `./start.command`. Needs Node.js 22 or later.
- **Anywhere with Node.js**: `node scripts/serve.mjs` (add `--port=5300` for another port, or
  `--base=/sigil/` to also serve under a sub-path).

Opening `index.html` straight from the folder won't work: browsers block the app's modules that way.
Use one of the launchers above.

## Test

```
npm test              unit tests (node --test; hash vectors, incremental hashing, parsers, storage, palette)
npm run typecheck     type check of the JSDoc (uses the TypeScript that ships with VS Code)
npm run test:browser  headless Chrome or Edge: main flow at the root and under /sigil/, the hash
                      checks in the browser against SubtleCrypto, and an offline run
```

The browser tests fail on any console error, any HTTP error (404 included) and any request that
leaves the app. Set `CHROME_PATH` to use a particular browser.

## How it's built

- No npm packages, no build step, no CDN, no frameworks: plain ES modules with JSDoc types.
- `src/hash/` holds the hash functions and the pure logic (checksum file parser, comparison,
  history). SHA-256, SHA-384 and SHA-512 use the browser's SubtleCrypto for small inputs (up to
  8 MB); larger inputs, and MD5 and SHA-1 always, use the JavaScript implementations, which are
  checked against SubtleCrypto and Node's crypto in the tests.
- `src/ui/` builds the screens. Motion respects `prefers-reduced-motion`: with it set, hashes appear
  at once, nothing counts up, blinks or sweeps, there are no scanlines, glow or particles.
- `fonts/` holds the two typefaces (Share Tech Mono and Fira Code, Latin subsets, SIL Open Font
  License), so nothing is fetched from a font service. `THIRD-PARTY-NOTICES.md` lists them with
  their SHA-256.
- `sw.js` caches the app shell; `scripts/make-icons.mjs` draws the PNG icons from `icons/icon.svg`.

Speed: SHA-256 and MD5 read large files at roughly 100 MB/s or more in this JavaScript. SHA-384 and
SHA-512 are much slower in JavaScript (about 10 MB/s), so a multi-gigabyte file takes a few minutes.
Files up to 8 MB use the browser's built-in SHA-384 and SHA-512, which are fast.

## Releases

Versions follow `MAJOR.MINOR.PATCH`. Each release adds an entry at the top of `CHANGELOG.md`, and
`package.json`, `sw.js` (`VERSION`) and `src/app/version.js` carry the same number.
`npm test` checks they agree.

## Licence

Copyright (c) 2026 Silverlight DevTech. All rights reserved. See `LICENSE`.
