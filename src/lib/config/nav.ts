import type { LucideIcon } from "lucide-react";
import {
  Activity,
  BarChart3,
  BrainCircuit,
  FileText,
  FlaskConical,
  GitCompareArrows,
  Layers,
  Target,
  Trophy,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
  status?: "ready" | "progress" | "planned";
};

export type NavSection = {
  label: string;
  items: NavItem[];
};

export const navSections: NavSection[] = [
  {
    label: "Discover",
    items: [
      {
        label: "Molecule Explorer",
        href: "/explorer",
        icon: FlaskConical,
        description: "Validate, standardize and inspect a molecule.",
        status: "ready",
      },
      {
        label: "Similarity Search",
        href: "/similarity",
        icon: GitCompareArrows,
        description: "Tanimoto nearest neighbours and chemical space.",
        status: "ready",
      },
      {
        label: "Library Import",
        href: "/library",
        icon: Layers,
        description: "Batch CSV/SDF validation and standardization log.",
        status: "ready",
      },
    ],
  },
  {
    label: "Predict",
    items: [
      {
        label: "QSAR",
        href: "/qsar",
        icon: Target,
        description: "EGFR activity prediction with applicability domain.",
        status: "ready",
      },
      {
        label: "ADMET",
        href: "/admet",
        icon: Activity,
        description: "Solubility, permeability, metabolism and toxicity.",
        status: "progress",
      },
    ],
  },
  {
    label: "Explain",
    items: [
      {
        label: "Explainability",
        href: "/explainability",
        icon: BrainCircuit,
        description: "SHAP, fingerprint attribution and uncertainty.",
        status: "ready",
      },
    ],
  },
  {
    label: "Prioritize",
    items: [
      {
        label: "Candidate Ranking",
        href: "/ranking",
        icon: Trophy,
        description: "Configurable multi-criteria prioritization.",
        status: "planned",
      },
    ],
  },
  {
    label: "Validate",
    items: [
      {
        label: "Benchmarks",
        href: "/benchmarks",
        icon: BarChart3,
        description: "Model comparisons, calibration and validation splits.",
        status: "planned",
      },
      {
        label: "Reports",
        href: "/reports",
        icon: FileText,
        description: "Exportable molecular intelligence reports.",
        status: "planned",
      },
    ],
  },
];

export const flatNavItems = navSections.flatMap((section) => section.items);

export function findNavItem(pathname: string) {
  return (
    flatNavItems.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
    ) ?? flatNavItems[0]
  );
}
