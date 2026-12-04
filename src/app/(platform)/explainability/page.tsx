import type { Metadata } from "next";
import { BarChart3, BrainCircuit, Fingerprint, ShieldCheck, Waves } from "lucide-react";

import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = {
  title: "Explainability",
  description:
    "SHAP attribution, fingerprint-to-substructure mapping, applicability domain and uncertainty.",
};

export default function ExplainabilityPage() {
  return (
    <ModulePlaceholder
      eyebrow="Explainable AI · Applicability · Uncertainty"
      title="Explainability Engine"
      description="A prediction is only useful if a scientist can see what drove it, whether the molecule is in domain and how much confidence the model deserves."
      icon={BrainCircuit}
      statusLabel="Planned · S9"
      features={[
        {
          title: "Global SHAP",
          description:
            "Which descriptors and fingerprint bits drive the model across the training distribution.",
          icon: BarChart3,
        },
        {
          title: "Local attribution",
          description:
            "Per-molecule contribution waterfall, mapped back to chemical substructures.",
          icon: Fingerprint,
        },
        {
          title: "Applicability domain",
          description:
            "Tanimoto and descriptor-distance flags: in-domain, borderline or out-of-domain.",
          icon: ShieldCheck,
        },
        {
          title: "Uncertainty",
          description:
            "Calibrated probabilities, ensemble disagreement and regression prediction intervals.",
          icon: Waves,
        },
      ]}
      dependencies={[
        "Trained QSAR and ADMET models with frozen feature specifications.",
        "Training fingerprints and descriptor distributions for the applicability domain.",
        "Calibration parameters fitted on validation data only.",
        "SHAP implementation compatible with the exported model format.",
        "A chemical interpretation review of the top attributed features.",
      ]}
      note="SHAP explains the model, not the biology. A high attribution for a fingerprint bit indicates model behaviour, not a validated mechanism."
    />
  );
}
