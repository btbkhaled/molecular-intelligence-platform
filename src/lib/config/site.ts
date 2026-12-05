export const siteConfig = {
  name: "Molecular Intelligence Platform",
  shortName: "Molecular Intelligence",
  description:
    "An end-to-end computational drug discovery platform integrating cheminformatics, QSAR, ADMET prediction, molecular similarity and explainable AI.",
  url: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  target: {
    name: "EGFR",
    chemblId: "CHEMBL203",
    endpoint: "IC50 → pIC50",
  },
  researchUseOnly:
    "Research use only. Predictions are hypotheses, not experimental or clinical evidence.",
  version: "1.0.0",
} as const;

export const platformStats = [
  {
    label: "Unique EGFR molecules",
    value: "6,557",
    detail: "ChEMBL_37 · strict S1 audit",
  },
  {
    label: "Murcko scaffolds",
    value: "2,432",
    detail: "Scaffold split ready",
  },
  {
    label: "Biochemical assays",
    value: "807",
    detail: "643 documents · confidence 8–9",
  },
  {
    label: "Validation splits",
    value: "3",
    detail: "Random · scaffold · external",
  },
] as const;
