/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// SHA-1 (FIPS 180-4). Legacy: collisions can be made on purpose, so use it
// only to match an existing SHA-1 value, never to prove a file is genuine.
import { BlockHasher, wordsToBytes } from "./blocks.js";

export class Sha1 extends BlockHasher {
  constructor() {
    super(64, 8, false);
    this.state = Uint32Array.from([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0]);
    this.w = new Uint32Array(80);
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
    for (let i = 16; i < 80; i++) {
      const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16];
      w[i] = (x << 1) | (x >>> 31);
    }
    let a = this.state[0], b = this.state[1], c = this.state[2], d = this.state[3], e = this.state[4];
    for (let i = 0; i < 80; i++) {
      let f, k;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const t = (((a << 5) | (a >>> 27)) + f + e + k + w[i]) | 0;
      e = d;
      d = c;
      c = (b << 30) | (b >>> 2);
      b = a;
      a = t;
    }
    this.state[0] += a;
    this.state[1] += b;
    this.state[2] += c;
    this.state[3] += d;
    this.state[4] += e;
  }

  /** @returns {Uint8Array} */
  output() {
    return wordsToBytes(this.state, false);
  }
}
