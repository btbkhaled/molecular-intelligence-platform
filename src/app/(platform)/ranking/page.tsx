import type { Metadata } from "next";
import { Filter, Scale, SlidersHorizontal, Trophy, Waves } from "lucide-react";

import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = {
  title: "Candidate Ranking",
  description:
    "Configurable multi-criteria prioritization with per-dimension scores and sensitivity analysis.",
};

export default function RankingPage() {
  return (
    <ModulePlaceholder
      eyebrow="Multi-criteria decision support"
      title="Candidate Ranking"
      description="Rank molecules by predicted activity, ADMET profile, physicochemical properties, similarity, applicability domain and uncertainty — with every dimension kept visible."
      icon={Trophy}
      statusLabel="Planned · S10"
      features={[
        {
          title: "Configurable weights",
          description:
            "The scientist chooses whether activity, safety or developability matters most.",
          icon: SlidersHorizontal,
        },
        {
          title: "Hard filters",
          description:
            "Optional eliminatory criteria such as out-of-domain, high hERG risk or invalid structure.",
          icon: Filter,
        },
        {
          title: "Per-dimension scores",
          description:
            "No opaque single score: each contribution remains visible and exportable.",
          icon: Scale,
        },
        {
          title: "Sensitivity analysis",
          description:
            "Rank stability under weight perturbations, with rank correlation summaries.",
          icon: Waves,
        },
      ]}
      dependencies={[
        "Validated QSAR predictions with applicability domain and uncertainty.",
        "ADMET endpoint predictions with calibrated probabilities or intervals.",
        "A documented normalization strategy for each criterion.",
        "Explicit hard-filter definitions and audit logs.",
        "A report template that shows the weights and the model versions.",
      ]}
      note="A ranking is a prioritization aid, not a decision. It must never hide the underlying scores or present a single number as a measure of clinical success."
    />
  );
}
