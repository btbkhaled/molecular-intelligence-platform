import type { Metadata } from "next";

import { AdmetExplorer } from "@/components/prediction/admet-explorer";

export const metadata: Metadata = {
  title: "ADMET Engine",
  description:
    "Endpoint-specific ADMET predictions for solubility, permeability, CYP3A4, hERG and Ames, with applicability domain.",
};

export default function AdmetPage() {
  return <AdmetExplorer />;
}
