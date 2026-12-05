import type { Metadata } from "next";

import { RankingExplorer } from "@/components/ranking/ranking-explorer";

export const metadata: Metadata = {
  title: "Candidate Ranking",
  description:
    "Transparent multi-criteria ranking across QSAR, ADMET, properties and confidence.",
};

export default function RankingPage() {
  return <RankingExplorer />;
}
