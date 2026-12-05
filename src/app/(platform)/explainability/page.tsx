import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  Fingerprint,
  Info,
  Lightbulb,
  Sparkles,
  Target,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";

import qsarBenchmark from "../../../../public/data/qsar_benchmark_summary.json";
import qsarTreeShap from "../../../../public/data/qsar_tree_shap.json";

export const metadata: Metadata = {
  title: "Explainability",
  description:
    "TreeSHAP global explanations for the deployed XGBoost EGFR model, with applicability domain and conformal uncertainty.",
};

const topDescriptors = qsarTreeShap.descriptors.slice(0, 8);
const topBits = qsarTreeShap.morgan_bits.slice(0, 12);
const treeMetrics = qsarBenchmark.classification.scaffold.XGBoost.test;

export default function ExplainabilityPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5 border-primary/20 bg-primary/5 text-primary">
              <BrainCircuit className="size-3" />
              Explainability
            </Badge>
            <Badge variant="success" className="gap-1.5">
              <Sparkles className="size-3" />
              TreeSHAP · live global
            </Badge>
            <Badge variant="outline" className="font-mono text-[10px]">
              EGFR XGBoost · ONNX
            </Badge>
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            Why does the model predict?
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            The deployed XGBoost classifier is explained with TreeSHAP on a
            1,000-molecule training sample. Global importance, base value and
            model behaviour are shown here; per-molecule explanations are
            available in the QSAR workspace.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/qsar">
            <Target className="size-4" />
            Run a local explanation
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-xs">
              <BarChart3 className="size-4 text-primary" />
              TreeSHAP base value
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-semibold">
              {qsarTreeShap.base_value_log_odds.toFixed(2)}
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
              Expected log-odds on the training distribution. Positive values
              push the model toward the active class.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/60">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-xs">
              <Sparkles className="size-4 text-primary" />
              Sample size
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-semibold">
              {qsarTreeShap.n_samples.toLocaleString()}
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
              Training molecules used for the global TreeSHAP estimate.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/60">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-xs">
              <Fingerprint className="size-4 text-primary" />
              Top descriptor
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-semibold">{topDescriptors[0]?.label}</p>
            <p className="mt-1 font-mono text-lg">
              {topDescriptors[0]?.mean_abs_shap.toFixed(3)}
            </p>
            <p className="mt-1 text-[10px] text-muted-foreground">
              Mean absolute TreeSHAP across the sample.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/60">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-xs">
              <BarChart3 className="size-4 text-primary" />
              Test MCC
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-semibold">{treeMetrics.mcc.toFixed(3)}</p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
              Scaffold test set · {treeMetrics.n} molecules · threshold{" "}
              {treeMetrics.decision_threshold?.toFixed(2)}.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="bg-card/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <BarChart3 className="size-4 text-primary" />
              TreeSHAP descriptor importance
            </CardTitle>
            <CardDescription>
              Mean absolute TreeSHAP for the deployed XGBoost classifier.
              Descriptor values are scaled before inference; the importance is
              relative to the model input.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {topDescriptors.map((item) => (
              <ImportanceBar
                key={item.key}
                label={item.label}
                value={item.mean_abs_shap}
                max={topDescriptors[0]?.mean_abs_shap ?? 1}
              />
            ))}
          </CardContent>
        </Card>

        <Card className="bg-card/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Fingerprint className="size-4 text-primary" />
              TreeSHAP Morgan-bit importance
            </CardTitle>
            <CardDescription>
              Top fingerprint bits by mean absolute TreeSHAP. Bit-to-substructure
              mapping is the next explainability step; bit indices are model
              features, not mechanisms.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {topBits.map((item) => (
              <ImportanceBar
                key={item.bit}
                label={`Morgan bit ${item.bit}`}
                value={item.mean_abs_shap}
                max={topBits[0]?.mean_abs_shap ?? 1}
              />
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="border-primary/20 bg-primary/5">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Lightbulb className="size-4 text-primary" />
            How to read this page
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-[11px] leading-relaxed text-muted-foreground sm:grid-cols-3">
          <div className="rounded-lg border border-border/50 bg-background/30 p-3">
            <p className="font-medium text-foreground">Exact for the tree model</p>
            <p className="mt-1">
              TreeSHAP is exact for the deployed XGBoost classifier. It explains
              the model, not the biology.
            </p>
          </div>
          <div className="rounded-lg border border-border/50 bg-background/30 p-3">
            <p className="font-medium text-foreground">Global vs local</p>
            <p className="mt-1">
              This page shows average behaviour. Local contributions in the QSAR
              workspace currently use the linear fallback as an interpretable
              surrogate.
            </p>
          </div>
          <div className="rounded-lg border border-border/50 bg-background/30 p-3">
            <p className="font-medium text-foreground">Not causal</p>
            <p className="mt-1">
              A high-importance descriptor is associated with model output; it
              is not proof of a mechanism or a therapeutic effect.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card/60">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <Info className="size-4 text-primary" />
            What remains
          </CardTitle>
          <CardDescription>
            Uncertainty is now live through split conformal prediction. Local
            TreeSHAP and chemical bit mapping remain the next explainability
            steps.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-[11px] leading-relaxed text-muted-foreground">
          <p>
            <span className="text-foreground">Conformal prediction</span> — 90%
            prediction intervals for pIC50 and ADMET regression, plus conformal
            classification sets in the QSAR workspace.
          </p>
          <p>
            <span className="text-foreground">Local TreeSHAP</span> — a
            TypeScript TreeSHAP implementation or precomputed per-molecule
            explanations.
          </p>
          <p>
            <span className="text-foreground">Fingerprint attribution</span> —
            map top Morgan bits to substructures with RDKit.js so the explanation
            becomes chemical, not just an index.
          </p>
          <Separator />
          <Button asChild size="sm" variant="outline">
            <Link href="/methodology">
              Read the methodology
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function ImportanceBar({
  label,
  value,
  max,
}: {
  label: string;
  value: number;
  max: number;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="truncate text-foreground">{label}</span>
        <span className="shrink-0 font-mono text-muted-foreground">{value.toFixed(3)}</span>
      </div>
      <Progress value={max > 0 ? (value / max) * 100 : 0} className="h-1.5" />
    </div>
  );
}
