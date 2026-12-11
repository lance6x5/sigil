# Changelog

## 0.2.0 — 2026-12-11
- A new look, styled after a vintage terminal. The light theme is a teleprinter printout: dark brown ink on tractor-feed paper, with sprocket holes down the margins. The dark theme is an amber phosphor screen, with faint scanlines and a soft glow.
- Hashes now type out character by character, like a printer striking them, with a block cursor at the print head.
- Results read as terminal output. A match shows an amber-bright OK cell and a check; a mismatch shows a red MISMATCH cell and a cross, and the differing characters are printed in reverse.
- Buttons look like bracketed keys, such as [ CHOOSE FILES ], and the current tab is shown in reverse video. Progress and the checksum tally are segment meters.
- The first match is marked with a spray of printed characters instead of confetti. With reduced motion turned on, there is no typing, blinking, scanlines, glow or spray: everything shows at once.
- New typefaces, Share Tech Mono and Fira Code, are included with the app, so it still works offline. The app icon is now amber on black.

## 0.1.1 — 2026-11-30
- Published online at https://lance6x5.github.io/sigil/ (GitHub Pages), as well as running from this folder.
- The source is kept on GitHub and synced automatically after every change.

## 0.1.0 — 2026-12-04
- First version: hash files (many at once, drag and drop) and text with SHA-256, SHA-384, SHA-512, SHA-1 and MD5; compare against an expected hash; check checksum files such as SHA256SUMS; keep a history of recent checks on this device.
