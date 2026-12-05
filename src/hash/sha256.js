/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// SHA-256 (FIPS 180-4), written so it can take a file a chunk at a time.
import { BlockHasher, wordsToBytes } from "./blocks.js";
import { SHA256_H, SHA256_K } from "./constants.js";

/**
 * @param {number} x
 * @param {number} n
 */
function rotr(x, n) {
  return (x >>> n) | (x << (32 - n));
}

export class Sha256 extends BlockHasher {
  constructor() {
    super(64, 8, false);
    this.state = new Uint32Array(SHA256_H);
    this.w = new Uint32Array(64);
  }

  /**
   * @param {Uint8Array} data
   * @param {number} offset
   */
  compress(data, offset) {
    const w = this.w;
    for (let i = 0; i < 16; i++) {
      const p = offset + 4 * i;
      w[i] = (data[p] << 24) | (data[p + 1] << 16) | (data[p + 2] << 8) | data[p + 3];
    }
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15];
      const y = w[i - 2];
      const s0 = rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3);
      const s1 = rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10);
      w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    let a = this.state[0], b = this.state[1], c = this.state[2], d = this.state[3];
    let e = this.state[4], f = this.state[5], g = this.state[6], h = this.state[7];
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) | 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) | 0;
    }
    const s = this.state;
    s[0] += a;
    s[1] += b;
    s[2] += c;
    s[3] += d;
    s[4] += e;
    s[5] += f;
    s[6] += g;
    s[7] += h;
  }

  /** @returns {Uint8Array} */
  output() {
    return wordsToBytes(this.state, false);
  }
}
