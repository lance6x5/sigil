/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// SHA-512 and SHA-384 (FIPS 180-4), computed on 32-bit halves so they run in
// plain JavaScript without BigInt, fast enough for large files.
import { BlockHasher, wordsToBytes } from "./blocks.js";
import { SHA384_H, SHA512_H, SHA512_K } from "./constants.js";

// Results of the 64-bit helpers below, as high and low 32-bit halves.
let rh = 0;
let rl = 0;

/**
 * Rotate a 64-bit value right by n (1 to 63).
 * @param {number} hi
 * @param {number} lo
 * @param {number} n
 */
function rotr(hi, lo, n) {
  if (n === 32) {
    rh = lo;
    rl = hi;
  } else if (n < 32) {
    rh = (hi >>> n) | (lo << (32 - n));
    rl = (lo >>> n) | (hi << (32 - n));
  } else {
    const m = n - 32;
    rh = (lo >>> m) | (hi << (32 - m));
    rl = (hi >>> m) | (lo << (32 - m));
  }
}

/**
 * Shift a 64-bit value right by n (1 to 31).
 * @param {number} hi
 * @param {number} lo
 * @param {number} n
 */
function shr(hi, lo, n) {
  rh = hi >>> n;
  rl = (lo >>> n) | (hi << (32 - n));
}

/**
 * rotr(ra) ^ rotr(rb) ^ rotr(rc), into rh and rl.
 * @param {number} hi
 * @param {number} lo
 * @param {number} ra
 * @param {number} rb
 * @param {number} rc
 */
function bigSigma(hi, lo, ra, rb, rc) {
  rotr(hi, lo, ra);
  const ah = rh, al = rl;
  rotr(hi, lo, rb);
  const bh = rh, bl = rl;
  rotr(hi, lo, rc);
  rh = rh ^ ah ^ bh;
  rl = rl ^ al ^ bl;
}

/**
 * rotr(ra) ^ rotr(rb) ^ shr(s), into rh and rl.
 * @param {number} hi
 * @param {number} lo
 * @param {number} ra
 * @param {number} rb
 * @param {number} s
 */
function smallSigma(hi, lo, ra, rb, s) {
  rotr(hi, lo, ra);
  const ah = rh, al = rl;
  rotr(hi, lo, rb);
  const bh = rh, bl = rl;
  shr(hi, lo, s);
  rh = rh ^ ah ^ bh;
  rl = rl ^ al ^ bl;
}

/**
 * Sum of five 64-bit values (pass zeros for unused ones), into rh and rl.
 * @param {number} ah @param {number} al
 * @param {number} bh @param {number} bl
 * @param {number} ch @param {number} cl
 * @param {number} dh @param {number} dl
 * @param {number} eh @param {number} el
 */
function add(ah, al, bh, bl, ch, cl, dh, dl, eh, el) {
  const lo = (al >>> 0) + (bl >>> 0) + (cl >>> 0) + (dl >>> 0) + (el >>> 0);
  const hi = (ah >>> 0) + (bh >>> 0) + (ch >>> 0) + (dh >>> 0) + (eh >>> 0) + Math.floor(lo / 0x100000000);
  rl = lo >>> 0;
  rh = hi >>> 0;
}

/**
 * @param {Uint8Array} data
 * @param {number} p
 */
function be32(data, p) {
  return (data[p] << 24) | (data[p + 1] << 16) | (data[p + 2] << 8) | data[p + 3];
}

export class Sha512 extends BlockHasher {
  constructor() {
    super(128, 16, false);
    /** Eight 64-bit words as [high, low] pairs. */
    this.state = new Uint32Array(SHA512_H);
    this.w = new Uint32Array(160);
    this.work = new Uint32Array(16);
  }

  /**
   * @param {Uint8Array} data
   * @param {number} offset
   */
  compress(data, offset) {
    const W = this.w;
    for (let i = 0; i < 32; i++) W[i] = be32(data, offset + 4 * i);
    for (let t = 16; t < 80; t++) {
      const x = 2 * (t - 15);
      const y = 2 * (t - 2);
      smallSigma(W[x], W[x + 1], 1, 8, 7);
      const s0h = rh, s0l = rl;
      smallSigma(W[y], W[y + 1], 19, 61, 6);
      add(W[2 * (t - 16)], W[2 * (t - 16) + 1], s0h, s0l, W[2 * (t - 7)], W[2 * (t - 7) + 1], rh, rl, 0, 0);
      W[2 * t] = rh;
      W[2 * t + 1] = rl;
    }
    // v holds a..h as pairs: v[0..1] is a, v[2..3] is b, and so on.
    const v = this.work;
    v.set(this.state);
    for (let t = 0; t < 80; t++) {
      const ah = v[0], al = v[1], eh = v[8], el = v[9];
      bigSigma(eh, el, 14, 18, 41);
      const s1h = rh, s1l = rl;
      const chh = (eh & v[10]) ^ (~eh & v[12]);
      const chl = (el & v[11]) ^ (~el & v[13]);
      add(v[14], v[15], s1h, s1l, chh, chl, SHA512_K[2 * t], SHA512_K[2 * t + 1], W[2 * t], W[2 * t + 1]);
      const t1h = rh, t1l = rl;
      bigSigma(ah, al, 28, 34, 39);
      const s0h = rh, s0l = rl;
      const mjh = (ah & v[2]) ^ (ah & v[4]) ^ (v[2] & v[4]);
      const mjl = (al & v[3]) ^ (al & v[5]) ^ (v[3] & v[5]);
      add(s0h, s0l, mjh, mjl, 0, 0, 0, 0, 0, 0);
      const t2h = rh, t2l = rl;
      add(v[6], v[7], t1h, t1l, 0, 0, 0, 0, 0, 0);
      const neh = rh, nel = rl;
      add(t1h, t1l, t2h, t2l, 0, 0, 0, 0, 0, 0);
      const nah = rh, nal = rl;
      v[14] = v[12];
      v[15] = v[13];
      v[12] = v[10];
      v[13] = v[11];
      v[10] = v[8];
      v[11] = v[9];
      v[8] = neh;
      v[9] = nel;
      v[6] = v[4];
      v[7] = v[5];
      v[4] = v[2];
      v[5] = v[3];
      v[2] = v[0];
      v[3] = v[1];
      v[0] = nah;
      v[1] = nal;
    }
    for (let i = 0; i < 8; i++) {
      add(this.state[2 * i], this.state[2 * i + 1], v[2 * i], v[2 * i + 1], 0, 0, 0, 0, 0, 0);
      this.state[2 * i] = rh;
      this.state[2 * i + 1] = rl;
    }
  }

  /** @returns {Uint8Array} */
  output() {
    return wordsToBytes(this.state, false);
  }
}

/** SHA-384: SHA-512 with other starting values, cut to 48 bytes. */
export class Sha384 extends Sha512 {
  constructor() {
    super();
    this.state = new Uint32Array(SHA384_H);
  }

  /** @returns {Uint8Array} */
  output() {
    return super.output().subarray(0, 48);
  }
}
