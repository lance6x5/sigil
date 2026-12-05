/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Round constants and starting values for SHA-256, SHA-384 and SHA-512.
// They are not typed in by hand: each is the first bits of the fractional
// part of a square or cube root of a prime (FIPS 180-4), worked out exactly
// with BigInt when this module loads.

/** @param {number} count @returns {number[]} */
export function firstPrimes(count) {
  /** @type {number[]} */
  const primes = [];
  for (let n = 2; primes.length < count; n++) {
    if (primes.every((p) => n % p !== 0)) primes.push(n);
  }
  return primes;
}

/** @param {bigint} n */
function bitLength(n) {
  return n.toString(2).length;
}

/**
 * The largest x with x * x * x <= n.
 * @param {bigint} n
 * @returns {bigint}
 */
export function integerCubeRoot(n) {
  if (n < 2n) return n;
  let x = 1n << BigInt(Math.floor(bitLength(n) / 3) + 1);
  for (;;) {
    const y = (2n * x + n / (x * x)) / 3n;
    if (y >= x) return x;
    x = y;
  }
}

/**
 * The largest x with x * x <= n.
 * @param {bigint} n
 * @returns {bigint}
 */
export function integerSquareRoot(n) {
  if (n < 2n) return n;
  let x = 1n << BigInt(Math.floor(bitLength(n) / 2) + 1);
  for (;;) {
    const y = (x + n / x) / 2n;
    if (y >= x) return x;
    x = y;
  }
}

/**
 * The first `bits` fractional bits of the square (power 2) or cube (power 3)
 * root of p.
 * @param {number} p
 * @param {2 | 3} power
 * @param {number} bits
 * @returns {bigint}
 */
export function fractionBits(p, power, bits) {
  const scaled = BigInt(p) << BigInt(power * bits);
  const root = power === 2 ? integerSquareRoot(scaled) : integerCubeRoot(scaled);
  return root & ((1n << BigInt(bits)) - 1n);
}

/**
 * Split 64-bit values into [high, low] 32-bit pairs, high word first.
 * @param {bigint[]} values
 * @returns {Uint32Array}
 */
function pairs64(values) {
  const out = new Uint32Array(values.length * 2);
  values.forEach((v, i) => {
    out[2 * i] = Number(v >> 32n);
    out[2 * i + 1] = Number(v & 0xffffffffn);
  });
  return out;
}

const PRIMES = firstPrimes(80);

/** SHA-256 round constants. */
export const SHA256_K = Uint32Array.from(PRIMES.slice(0, 64), (p) => Number(fractionBits(p, 3, 32)));
/** SHA-256 starting values. */
export const SHA256_H = Uint32Array.from(PRIMES.slice(0, 8), (p) => Number(fractionBits(p, 2, 32)));
/** SHA-512 round constants, as [high, low] pairs. */
export const SHA512_K = pairs64(PRIMES.slice(0, 80).map((p) => fractionBits(p, 3, 64)));
/** SHA-512 starting values, as [high, low] pairs. */
export const SHA512_H = pairs64(PRIMES.slice(0, 8).map((p) => fractionBits(p, 2, 64)));
/** SHA-384 starting values (the 9th to 16th primes), as [high, low] pairs. */
export const SHA384_H = pairs64(PRIMES.slice(8, 16).map((p) => fractionBits(p, 2, 64)));
