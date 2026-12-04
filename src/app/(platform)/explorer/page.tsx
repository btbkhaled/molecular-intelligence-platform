import type { Metadata } from "next";

import { MoleculeExplorer } from "@/components/molecule/molecule-explorer";

export const metadata: Metadata = {
  title: "Molecule Explorer",
  description:
    "Validate a SMILES string, inspect its 2D structure and compute physicochemical descriptors locally with RDKit.js.",
};

export default async function ExplorerPage({
  searchParams,
}: {
  searchParams: Promise<{ smiles?: string }>;
}) {
  const params = await searchParams;
  const initialSmiles = typeof params.smiles === "string" ? params.smiles : undefined;

  return <MoleculeExplorer initialSmiles={initialSmiles} />;
}
