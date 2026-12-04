/**
 * Bit-level helpers for Morgan fingerprints returned by RDKit.js.
 *
 * RDKit.js returns fingerprints as Uint8Array packed bytes (256 bytes for a
 * 2048-bit fingerprint). Tanimoto similarity is computed on the packed
 * representation, so no bit-string allocation is needed.
 */

const POPCOUNT = new Uint8Array(256);

for (let i = 0; i < 256; i += 1) {
  POPCOUNT[i] = (i & 1) + POPCOUNT[i >> 1];
}

export function popcount(bytes: Uint8Array): number {
  let total = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    total += POPCOUNT[bytes[i]];
  }
  return total;
}

export function tanimotoSimilarity(a: Uint8Array, b: Uint8Array): number {
  if (a.length !== b.length) {
    throw new Error("Fingerprint lengths must match.");
  }

  let intersection = 0;
  let union = 0;

  for (let i = 0; i < a.length; i += 1) {
    const ai = a[i];
    const bi = b[i];
    intersection += POPCOUNT[ai & bi];
    union += POPCOUNT[ai | bi];
  }

  return union === 0 ? 0 : intersection / union;
}

export function fingerprintBitCount(bytes: Uint8Array): number {
  return popcount(bytes);
}
