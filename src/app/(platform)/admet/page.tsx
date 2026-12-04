import type { Metadata } from "next";
import { Activity, Droplets, Pill, ShieldAlert } from "lucide-react";

import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = {
  title: "ADMET Engine",
  description:
    "Endpoint-specific ADMET models for solubility, permeability, metabolism and toxicity.",
};

export default function AdmetPage() {
  return (
    <ModulePlaceholder
      eyebrow="Absorption · Distribution · Metabolism · Excretion · Toxicity"
      title="ADMET Engine"
      description="Endpoint-specific models built from Therapeutics Data Commons benchmarks. Each endpoint has its own dataset, split, metrics, model card and limitations."
      icon={Activity}
      statusLabel="In progress · S7"
      features={[
        {
          title: "Solubility",
          description:
            "Aqueous solubility regression, a first filter for absorption and formulation risk.",
          icon: Droplets,
        },
        {
          title: "Permeability",
          description:
            "Caco-2 permeability regression, with uncertainty intervals and applicability domain.",
          icon: Pill,
        },
        {
          title: "Metabolism",
          description:
            "CYP3A4 inhibition classification, relevant to metabolic stability and drug–drug interactions.",
          icon: Activity,
        },
        {
          title: "Toxicity",
          description:
            "hERG cardiotoxicity and Ames mutagenicity classification, with calibration and flags.",
          icon: ShieldAlert,
        },
      ]}
      dependencies={[
        "TDC endpoint audit: size, label definition, license and split availability.",
        "Per-endpoint standardization and deduplication.",
        "Baseline models before hyperparameter tuning.",
        "Official TDC splits or scaffold splits, with external validation where possible.",
        "Model cards documenting intended use and failure modes.",
      ]}
      note="ADMET predictions are not clinical evidence. A favorable hERG or Ames probability does not establish safety; experimental and regulatory evaluation remain mandatory."
    />
  );
}
