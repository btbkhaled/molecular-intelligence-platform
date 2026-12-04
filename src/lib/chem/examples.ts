export type MoleculeExample = {
  name: string;
  smiles: string;
  note: string;
};

export const moleculeExamples: MoleculeExample[] = [
  {
    name: "Gefitinib",
    smiles: "COC1=C(C=C2C(=C1)N=CN=C2NC3=CC(=C(C=C3)F)Cl)OCCCN4CCOCC4",
    note: "EGFR inhibitor · approved drug",
  },
  {
    name: "Erlotinib",
    smiles: "COCCOC1=C(C=C2C(=C1)C(=NC=N2)NC3=CC=CC(=C3)C#C)OCCOC",
    note: "EGFR inhibitor · approved drug",
  },
  {
    name: "Osimertinib",
    smiles:
      "CN1C=C(C2=CC=CC=C21)C3=NC(=NC=C3)NC4=C(C=C(C(=C4)NC(=O)C=C)N(C)CCN(C)C)OC",
    note: "EGFR mutant inhibitor · covalent",
  },
  {
    name: "Caffeine",
    smiles: "CN1C=NC2=C1C(=O)N(C(=O)N2C)C",
    note: "Non-EGFR control",
  },
  {
    name: "Aspirin",
    smiles: "CC(=O)OC1=CC=CC=C1C(=O)O",
    note: "Small molecule control",
  },
];
