import type { Metadata } from "next";
import { FileText, FlaskConical, ShieldCheck, Stamp } from "lucide-react";

import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = {
  title: "Research Reports",
  description:
    "Exportable molecular intelligence reports with model versions, predictions and limitations.",
};

export default function ReportsPage() {
  return (
    <ModulePlaceholder
      eyebrow="Scientific reporting"
      title="Research Reports"
      description="Generate a molecular profile that a collaborator can audit: structure, descriptors, predictions, applicability domain, uncertainty, model versions and limitations."
      icon={FileText}
      statusLabel="Planned · S11"
      features={[
        {
          title: "Molecular report",
          description:
            "One-page profile with structure, properties, predictions and explanation.",
          icon: FlaskConical,
        },
        {
          title: "Model provenance",
          description:
            "Model name, version, training data, split strategy and benchmark metrics.",
          icon: Stamp,
        },
        {
          title: "Limitations",
          description:
            "Applicability domain, uncertainty and known failure modes included by default.",
          icon: ShieldCheck,
        },
        {
          title: "Export",
          description:
            "HTML and JSON first; PDF via a print-optimized layout.",
          icon: FileText,
        },
      ]}
      dependencies={[
        "Stable model registry with versioned artifacts and metadata.",
        "Prediction payloads that include AD, uncertainty and explanations.",
        "Report templates reviewed for scientific accuracy.",
        "Export tests that preserve numbers, units and model versions.",
      ]}
      note="Reports are research artifacts. They must not be presented as regulatory submissions or clinical decision documents."
    />
  );
}
