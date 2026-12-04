export type DemoMolecule = {
  name: string;
  smiles: string;
  note: string;
  category: "EGFR" | "Kinase" | "Control";
};

export const demoLibrary: DemoMolecule[] = [
  {
    name: "Gefitinib",
    smiles: "COC1=C(C=C2C(=C1)N=CN=C2NC3=CC(=C(C=C3)F)Cl)OCCCN4CCOCC4",
    note: "EGFR inhibitor · approved drug",
    category: "EGFR",
  },
  {
    name: "Erlotinib",
    smiles: "COCCOC1=C(C=C2C(=C1)C(=NC=N2)NC3=CC=CC(=C3)C#C)OCCOC",
    note: "EGFR inhibitor · approved drug",
    category: "EGFR",
  },
  {
    name: "Osimertinib",
    smiles:
      "CN1C=C(C2=CC=CC=C21)C3=NC(=NC=C3)NC4=C(C=C(C(=C4)NC(=O)C=C)N(C)CCN(C)C)OC",
    note: "EGFR mutant inhibitor · covalent",
    category: "EGFR",
  },
  {
    name: "Lapatinib",
    smiles:
      "CS(=O)(=O)CCNCC1=CC=C(O1)C2=CC3=C(C=C2)N=CN=C3NC4=CC(=C(C=C4)OCC5=CC(=CC=C5)F)Cl",
    note: "EGFR/HER2 inhibitor · approved drug",
    category: "EGFR",
  },
  {
    name: "Afatinib",
    smiles:
      "CN(C)CC=CC(=O)NC1=C(C=C2C(=C1)C(=NC=N2)NC3=CC(=C(C=C3)F)Cl)OC4CCOC4",
    note: "EGFR/HER2 inhibitor · covalent",
    category: "EGFR",
  },
  {
    name: "Dacomitinib",
    smiles:
      "COC1=C(C=C2C(=C1)N=CN=C2NC3=CC(=C(C=C3)F)Cl)NC(=O)C=CCN4CCCCC4",
    note: "EGFR/HER2 inhibitor · covalent",
    category: "EGFR",
  },
  {
    name: "Imatinib",
    smiles:
      "CC1=C(C=C(C=C1)NC(=O)C2=CC=C(C=C2)CN3CCN(CC3)C)NC4=NC=CC(=N4)C5=CN=CC=C5",
    note: "BCR-ABL kinase inhibitor",
    category: "Kinase",
  },
  {
    name: "Caffeine",
    smiles: "CN1C=NC2=C1C(=O)N(C(=O)N2C)C",
    note: "Non-EGFR control · xanthine",
    category: "Control",
  },
  {
    name: "Aspirin",
    smiles: "CC(=O)OC1=CC=CC=C1C(=O)O",
    note: "Small molecule control",
    category: "Control",
  },
  {
    name: "Warfarin",
    smiles: "CC(=O)CC(C1=CC=CC=C1)C2=C(C3=CC=CC=C3OC2=O)O",
    note: "Anticoagulant control",
    category: "Control",
  },
  {
    name: "Donepezil",
    smiles: "COC1=C(C=C2C(=C1)CC(C2=O)CC3CCN(CC3)CC4=CC=CC=C4)OC",
    note: "AChE inhibitor · control",
    category: "Control",
  },
  {
    name: "Acetaminophen",
    smiles: "CC(=O)NC1=CC=C(C=C1)O",
    note: "Analgesic control",
    category: "Control",
  },
];
