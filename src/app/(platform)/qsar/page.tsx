import type { Metadata } from "next";

import { QsarExplorer } from "@/components/prediction/qsar-explorer";

export const metadata: Metadata = {
  title: "QSAR Engine",
  description:
    "EGFR pIC50 regression and active/inactive classification with a scaffold-validated baseline model.",
};

export default async function QsarPage({
  searchParams,
}: {
  searchParams: Promise<{ smiles?: string }>;
}) {
  const params = await searchParams;
  const initialSmiles = typeof params.smiles === "string" ? params.smiles : undefined;

  return <QsarExplorer initialSmiles={initialSmiles} />;
}
