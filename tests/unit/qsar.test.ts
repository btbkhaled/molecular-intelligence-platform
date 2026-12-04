import { describe, expect, it } from "vitest";

import {
  buildFeatureVector,
  computeApplicabilityDomain,
  morganBitsFromBytes,
  scaledDescriptors,
  sigmoid,
  topContributions,
  type QsarModel,
} from "@/lib/ml/qsar";

describe("QSAR feature pipeline", () => {
  it("expands RDKit.js bytes with least-significant-bit order", () => {
    const bits = morganBitsFromBytes(new Uint8Array([0b00000010, 0b10000000]), 16);
    expect(Array.from(bits)).toEqual([
      0, 1, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 1,
    ]);
  });

  it("builds a feature vector with Morgan bits first", () => {
    const vector = buildFeatureVector(new Uint8Array([1, 0, 1]), [2.5, -1]);
    expect(Array.from(vector)).toEqual([1, 0, 1, 2.5, -1]);
  });

  it("applies the descriptor scaler", () => {
    const scaled = scaledDescriptors([10, 20], { mean: [5, 10], scale: [2, 5] });
    expect(scaled).toEqual([2.5, 2]);
  });

  it("returns 0.5 for a zero logit", () => {
    expect(sigmoid(0)).toBe(0.5);
    expect(sigmoid(10)).toBeGreaterThan(0.999);
    expect(sigmoid(-10)).toBeLessThan(0.001);
  });

  it("ranks the largest absolute contributions first", () => {
    const result = topContributions(
      [1, 2, 3, 4, 5, 6],
      new Float32Array([1, 0, 1, 0, 0.5, -0.5]),
      [
        { key: "a", label: "A", unit: "", digits: 2 },
        { key: "b", label: "B", unit: "", digits: 2 },
      ],
      4,
    );

    expect(result.descriptors[0].label).toBe("B");
    expect(result.descriptors[0].contribution).toBeCloseTo(-3);
    expect(result.bits[0].label).toBe("Morgan bit 2");
    expect(result.bits[0].contribution).toBeCloseTo(3);
  });

  it("centers contributions on the training feature means", () => {
    const result = topContributions(
      [1, 2, 3, 4, 5, 6],
      new Float32Array([1, 0, 1, 0, 0.5, -0.5]),
      [
        { key: "a", label: "A", unit: "", digits: 2 },
        { key: "b", label: "B", unit: "", digits: 2 },
      ],
      4,
      [0.5, 0.5, 0, 0, 0, 0],
    );

    expect(result.bits[0].label).toBe("Morgan bit 2");
    expect(result.bits[0].contribution).toBeCloseTo(3);
    expect(result.bits[1].label).toBe("Morgan bit 1");
    expect(result.bits[1].contribution).toBeCloseTo(-1);
  });
});

describe("applicability domain", () => {
  const model = {
    applicability_domain: {
      in_domain_threshold: 0.9,
      out_domain_threshold: 0.4,
      n_bits: 8,
      count: 2,
    },
  } as unknown as QsarModel;

  it("flags a close query as in-domain", () => {
    const training = new Uint8Array([0b00000001, 0b00000011]);
    const result = computeApplicabilityDomain(new Uint8Array([0b00000001]), training, model);
    expect(result.maxSimilarity).toBe(1);
    expect(result.status).toBe("in-domain");
  });

  it("flags a distant query as out-of-domain", () => {
    const training = new Uint8Array([0b00000001, 0b00000011]);
    const result = computeApplicabilityDomain(new Uint8Array([0b10000000]), training, model);
    expect(result.maxSimilarity).toBe(0);
    expect(result.status).toBe("out-of-domain");
  });
});
