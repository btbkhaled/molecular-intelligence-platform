import type { Metadata } from "next";
import { BrainCircuit, GitCompareArrows, Target, TrendingUp } from "lucide-react";

import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = {
  title: "QSAR Engine",
  description:
    "EGFR activity prediction, scaffold-aware validation and applicability domain.",
};

export default function QsarPage() {
  return (
    <ModulePlaceholder
      eyebrow="Quantitative Structure–Activity Relationship"
      title="QSAR Engine"
      description="Predict EGFR inhibitory activity from molecular structure, with a validation protocol built around scaffold generalization, calibration and applicability domain."
      icon={Target}
      statusLabel="In progress · S5"
      features={[
        {
          title: "Classification",
          description:
            "Active / inactive prediction at a documented pIC50 threshold, with PR-AUC, MCC and calibration.",
          icon: Target,
        },
        {
          title: "Regression",
          description:
            "pIC50 prediction with MAE, RMSE, R², Pearson and Spearman, plus prediction intervals.",
          icon: TrendingUp,
        },
        {
          title: "Scaffold validation",
          description:
            "Murcko scaffold split as the primary estimate, with random and external test sets reported separately.",
          icon: GitCompareArrows,
        },
        {
          title: "Explainability",
          description:
            "SHAP attribution, fingerprint-bit mapping and out-of-domain flags for every prediction.",
          icon: BrainCircuit,
        },
      ]}
      dependencies={[
        "S1 target audit and GO/NO-GO decision for EGFR (CHEMBL203).",
        "Standardized, deduplicated dataset with a frozen endpoint definition.",
        "Reproducible descriptors and Morgan fingerprints.",
        "Model training, ONNX export and parity checks.",
        "Benchmark gate: random, scaffold and external test results.",
      ]}
      note="The QSAR model is ligand-based: it does not see the protein structure, ATP concentration or binding mode. Covalent and mutant EGFR inhibitors may require separate analysis."
    />
  );
}
