/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// MD5 (RFC 1321). Legacy: it can be forged, so use it only to match an
// existing MD5 value, never to prove a file is genuine.
import { BlockHasher, wordsToBytes } from "./blocks.js";

const SHIFTS = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];
/** floor(2^32 * abs(sin(i + 1))), from RFC 1321. */
const K = Uint32Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000));

export class Md5 extends BlockHasher {
  constructor() {
    super(64, 8, true);
    this.state = Uint32Array.from([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476]);
    this.words = new Uint32Array(16);
  }

  /**
   * @param {Uint8Array} data
   * @param {number} offset
   */
  compress(data, offset) {
    const M = this.words;
    for (let i = 0; i < 16; i++) {
      const p = offset + 4 * i;
      M[i] = data[p] | (data[p + 1] << 8) | (data[p + 2] << 16) | (data[p + 3] << 24);
    }
    let a = this.state[0], b = this.state[1], c = this.state[2], d = this.state[3];
    for (let i = 0; i < 64; i++) {
      let f, g;
      if (i < 16) {
        f = (b & c) | (~b & d);
        g = i;
      } else if (i < 32) {
        f = (d & b) | (~d & c);
        g = (5 * i + 1) & 15;
      } else if (i < 48) {
        f = b ^ c ^ d;
        g = (3 * i + 5) & 15;
      } else {
        f = c ^ (b | ~d);
        g = (7 * i) & 15;
      }
      const sum = (a + f + K[i] + M[g]) | 0;
      a = d;
      d = c;
      c = b;
      b = (b + ((sum << SHIFTS[i]) | (sum >>> (32 - SHIFTS[i])))) | 0;
    }
    this.state[0] += a;
    this.state[1] += b;
    this.state[2] += c;
    this.state[3] += d;
  }

  /** @returns {Uint8Array} */
  output() {
    return wordsToBytes(this.state, true);
  }
}
