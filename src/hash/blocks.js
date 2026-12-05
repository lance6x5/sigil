/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Shared buffering and padding for the pure-JavaScript hash functions. Bytes
// can arrive in any number of update() calls, so a large file can be read in
// chunks and the digest is the same as hashing it in one piece.

/**
 * @param {ArrayLike<number>} words 32-bit words
 * @param {boolean} littleEndian
 * @returns {Uint8Array}
 */
export function wordsToBytes(words, littleEndian) {
  const out = new Uint8Array(words.length * 4);
  const view = new DataView(out.buffer);
  for (let i = 0; i < words.length; i++) view.setUint32(4 * i, words[i] >>> 0, littleEndian);
  return out;
}

/**
 * Shared update() and padding. Subclasses supply the compression function.
 * @abstract
 */
export class BlockHasher {
  /**
   * @param {number} blockSize Bytes per compression block: 64, or 128 for SHA-512.
   * @param {number} lengthBytes Bytes reserved at the end for the message length: 8, or 16.
   * @param {boolean} littleEndian True for MD5, false for the SHA family.
   */
  constructor(blockSize, lengthBytes, littleEndian) {
    this.blockSize = blockSize;
    this.lengthBytes = lengthBytes;
    this.littleEndian = littleEndian;
    this.buffer = new Uint8Array(blockSize);
    this.bufferLength = 0;
    this.totalBytes = 0;
    this.finished = false;
  }

  /**
   * @param {Uint8Array} data
   * @returns {this}
   */
  update(data) {
    if (this.finished) throw new Error("This hash is already finished.");
    this.totalBytes += data.length;
    let offset = 0;
    if (this.bufferLength > 0) {
      const take = Math.min(this.blockSize - this.bufferLength, data.length);
      this.buffer.set(data.subarray(0, take), this.bufferLength);
      this.bufferLength += take;
      offset = take;
      if (this.bufferLength < this.blockSize) return this;
      this.compress(this.buffer, 0);
      this.bufferLength = 0;
    }
    while (data.length - offset >= this.blockSize) {
      this.compress(data, offset);
      offset += this.blockSize;
    }
    if (offset < data.length) {
      this.buffer.set(data.subarray(offset), 0);
      this.bufferLength = data.length - offset;
    }
    return this;
  }

  /** @returns {Uint8Array} The digest. Can be taken once. */
  digest() {
    if (this.finished) throw new Error("This hash is already finished.");
    const bits = this.totalBytes * 8;
    const used = this.totalBytes % this.blockSize;
    // Pad with a 1 bit, then zeros, so the length lands on the last bytes of a block.
    const padLength = (((this.blockSize - this.lengthBytes - 1 - used) % this.blockSize) + this.blockSize) % this.blockSize;
    const tail = new Uint8Array(1 + padLength + this.lengthBytes);
    tail[0] = 0x80;
    const view = new DataView(tail.buffer);
    const hi = Math.floor(bits / 0x100000000);
    const lo = bits % 0x100000000;
    const at = tail.length - 8;
    if (this.littleEndian) {
      view.setUint32(at, lo, true);
      view.setUint32(at + 4, hi, true);
    } else {
      view.setUint32(at, hi, false);
      view.setUint32(at + 4, lo, false);
    }
    this.update(tail);
    this.finished = true;
    return this.output();
  }

  /**
   * @param {Uint8Array} _data
   * @param {number} _offset Start of one full block.
   */
  compress(_data, _offset) {
    throw new Error("compress() is not implemented");
  }

  /** @returns {Uint8Array} */
  output() {
    throw new Error("output() is not implemented");
  }
}
