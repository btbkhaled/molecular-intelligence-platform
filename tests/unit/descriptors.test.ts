import { describe, expect, it } from "vitest";

import {
  descriptor,
  firstDescriptor,
  lipinskiVeberChecks,
  parseDescriptors,
} from "@/lib/chem/descriptors";

describe("descriptor helpers", () => {
  it("parses RDKit JSON into numeric values", () => {
    const parsed = parseDescriptors('{"amw":446.9,"CrippenClogP":4.28}');
    expect(parsed.amw).toBe(446.9);
    expect(parsed.CrippenClogP).toBe(4.28);
  });

  it("falls back when a descriptor is missing", () => {
    expect(descriptor({}, "amw", 12.5)).toBe(12.5);
    expect(firstDescriptor({}, ["amw", "exactmw"], 7)).toBe(7);
  });

  it("passes a drug-like profile", () => {
    const checks = lipinskiVeberChecks({
      amw: 446.9,
      CrippenClogP: 4.28,
      NumHBD: 1,
      NumHBA: 7,
      tpsa: 68.7,
      NumRotatableBonds: 7,
    });
    expect(checks.every((check) => check.passes)).toBe(true);
  });

  it("flags a molecule above the molecular-weight limit", () => {
    const checks = lipinskiVeberChecks({
      amw: 620,
      CrippenClogP: 2,
      NumHBD: 2,
      NumHBA: 4,
      tpsa: 80,
      NumRotatableBonds: 4,
    });
    expect(checks.find((check) => check.label === "Molecular weight")?.passes).toBe(false);
  });
});
