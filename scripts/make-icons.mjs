/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// Draws the app icons as PNGs with Node built-ins only (zlib for PNG). The
// design matches icons/icon.svg: a near-black tile with an amber hash mark.
//   node scripts/make-icons.mjs
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { ROOT } from "./serve.mjs";

const TILE = [0x0d, 0x0a, 0x05];
const MARK = [0xff, 0xb6, 0x27];
// The hash mark, in the 64-unit artwork space of icon.svg.
const BARS = [
  [24, 14, 30, 50],
  [36, 14, 42, 50],
  [14, 22, 50, 28],
  [14, 36, 50, 42],
];

/**
 * @param {number} size
 * @param {{ rounded: boolean }} style Maskable icons are square (the OS masks them).
 */
function draw(size, style) {
  const px = Buffer.alloc(size * size * 4);
  const SS = 4;
  const radius = 6 / 64;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let tile = 0;
      let mark = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const fx = x + (sx + 0.5) / SS;
          const fy = y + (sy + 0.5) / SS;
          const u = (fx / size) * 64;
          const v = (fy / size) * 64;
          if (inTile(u, v, style.rounded, radius * 64)) tile++;
          if (BARS.some(([x0, y0, x1, y1]) => u >= x0 && u <= x1 && v >= y0 && v <= y1)) mark++;
        }
      }
      const n = SS * SS;
      const t = tile / n;
      const m = mark / n;
      const i = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) {
        const background = t > 0 ? TILE[c] : 0;
        px[i + c] = Math.round(background * (1 - m) + MARK[c] * m);
      }
      px[i + 3] = Math.round(255 * t);
    }
  }
  return encodePng(px, size, size);
}

/**
 * @param {number} u
 * @param {number} v
 * @param {boolean} rounded
 * @param {number} r
 */
function inTile(u, v, rounded, r) {
  if (u < 0 || v < 0 || u > 64 || v > 64) return false;
  if (!rounded) return true;
  const cx = Math.min(Math.max(u, r), 64 - r);
  const cy = Math.min(Math.max(v, r), 64 - r);
  return Math.hypot(u - cx, v - cy) <= r;
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

/** @param {Buffer} buf */
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** @param {string} type @param {Buffer} data */
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** @param {Buffer} rgba @param {number} w @param {number} h */
function encodePng(rgba, w, h) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const outputs = [
  ["icon-192.png", 192, { rounded: true }],
  ["icon-512.png", 512, { rounded: true }],
  ["icon-maskable-512.png", 512, { rounded: false }],
];
for (const [name, size, style] of outputs) {
  fs.writeFileSync(path.join(ROOT, "icons", name), draw(size, style));
  console.log(`wrote icons/${name}`);
}
