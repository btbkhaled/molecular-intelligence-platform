export type RDKitDescriptors = Record<string, number>;

export function parseDescriptors(json: string): RDKitDescriptors {
  try {
    const parsed = JSON.parse(json) as Record<string, number | string>;
    return Object.fromEntries(
      Object.entries(parsed).map(([key, value]) => [key, Number(value)]),
    );
  } catch {
    return {};
  }
}

export function descriptor(descriptors: RDKitDescriptors, key: string, fallback = 0) {
  const value = descriptors[key];
  return Number.isFinite(value) ? value : fallback;
}

export function firstDescriptor(
  descriptors: RDKitDescriptors,
  keys: string[],
  fallback = 0,
) {
  for (const key of keys) {
    const value = descriptors[key];
    if (Number.isFinite(value)) return value;
  }
  return fallback;
}

export type PropertyCheck = {
  label: string;
  value: string;
  limit: string;
  passes: boolean;
};

export function lipinskiVeberChecks(descriptors: RDKitDescriptors): PropertyCheck[] {
  const mw = firstDescriptor(descriptors, ["amw", "exactmw", "MolWt"]);
  const logp = firstDescriptor(descriptors, ["CrippenClogP", "MolLogP"]);
  const hbd = firstDescriptor(descriptors, ["NumHBD", "lipinskiHBD"]);
  const hba = firstDescriptor(descriptors, ["NumHBA", "lipinskiHBA"]);
  const tpsa = firstDescriptor(descriptors, ["tpsa", "TPSA"]);
  const rotatable = firstDescriptor(descriptors, ["NumRotatableBonds"]);

  return [
    { label: "Molecular weight", value: mw.toFixed(1), limit: "≤ 500", passes: mw <= 500 },
    { label: "cLogP", value: logp.toFixed(2), limit: "≤ 5", passes: logp <= 5 },
    { label: "H-bond donors", value: hbd.toFixed(0), limit: "≤ 5", passes: hbd <= 5 },
    { label: "H-bond acceptors", value: hba.toFixed(0), limit: "≤ 10", passes: hba <= 10 },
    { label: "TPSA", value: tpsa.toFixed(1), limit: "≤ 140 Å²", passes: tpsa <= 140 },
    {
      label: "Rotatable bonds",
      value: rotatable.toFixed(0),
      limit: "≤ 10",
      passes: rotatable <= 10,
    },
  ];
}
