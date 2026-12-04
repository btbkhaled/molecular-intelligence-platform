import { describe, expect, it } from "vitest";

import { popcount, tanimotoSimilarity } from "@/lib/chem/fingerprints";

describe("fingerprint helpers", () => {
  it("counts set bits in a byte array", () => {
    expect(popcount(new Uint8Array([0b00000000]))).toBe(0);
    expect(popcount(new Uint8Array([0b11111111]))).toBe(8);
    expect(popcount(new Uint8Array([0b10101010, 0b00001111]))).toBe(8);
  });

  it("returns 1 for identical fingerprints", () => {
    const a = new Uint8Array([0b10101010, 0b00001111]);
    expect(tanimotoSimilarity(a, a)).toBe(1);
  });

  it("returns 0 for disjoint fingerprints", () => {
    const a = new Uint8Array([0b11110000]);
    const b = new Uint8Array([0b00001111]);
    expect(tanimotoSimilarity(a, b)).toBe(0);
  });

  it("computes a half-overlap Tanimoto", () => {
    const a = new Uint8Array([0b11110000]);
    const b = new Uint8Array([0b11001100]);
    // intersection: 2 bits, union: 6 bits
    expect(tanimotoSimilarity(a, b)).toBeCloseTo(2 / 6, 8);
  });

  it("rejects mismatched fingerprint lengths", () => {
    expect(() =>
      tanimotoSimilarity(new Uint8Array([1]), new Uint8Array([1, 2])),
    ).toThrow(/lengths must match/i);
  });
});
