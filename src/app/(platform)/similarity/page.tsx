import type { Metadata } from "next";

import { SimilarityExplorer } from "@/components/similarity/similarity-explorer";

export const metadata: Metadata = {
  title: "Similarity Search",
  description:
    "Search the 6,557-molecule EGFR audit library by Morgan fingerprint Tanimoto similarity.",
};

export default async function SimilarityPage({
  searchParams,
}: {
  searchParams: Promise<{ smiles?: string }>;
}) {
  const params = await searchParams;
  const initialSmiles = typeof params.smiles === "string" ? params.smiles : undefined;

  return <SimilarityExplorer initialSmiles={initialSmiles} />;
}
