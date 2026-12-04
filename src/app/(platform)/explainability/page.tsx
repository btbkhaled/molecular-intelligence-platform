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

import qsarBaseline from "../../../../public/data/qsar_baseline_summary.json";

export const metadata: Metadata = {
  title: "Explainability",
  description:
    "Exact linear SHAP for the EGFR QSAR baseline: global descriptor and fingerprint importance, base value and limitations.",
};

const topDescriptors = qsarBaseline.global_importance.descriptors.slice(0, 8);
const topBits = qsarBaseline.global_importance.morgan_bits.slice(0, 12);
const testMetrics = qsarBaseline.classification.scaffold.test;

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
              Linear SHAP · live
            </Badge>
            <Badge variant="outline" className="font-mono text-[10px]">
              EGFR baseline · v{qsarBaseline.model.version}
            </Badge>
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            Why does the baseline predict?
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            For the deployed linear model, Shapley values are exact and cheap:
            each contribution is the coefficient multiplied by the deviation
            from the training mean. This page shows global importance and the
            model&apos;s base value; local explanations are available in the QSAR
            workspace.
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
              Base probability
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-semibold">
              {(qsarBaseline.base_probability * 100).toFixed(1)}%
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
              Expected calibrated probability on the training distribution. It
              reflects the 81.6% active prevalence and the model intercept.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/60">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-xs">
              <Target className="size-4 text-primary" />
              Decision threshold
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-semibold">
              {qsarBaseline.decision_threshold.toFixed(2)}
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
              Selected on validation as the highest specificity with sensitivity
              ≥ 70%.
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
            <p className="mt-1 font-mono text-lg text-foreground">
              {topDescriptors[0]?.mean_abs_shap.toFixed(3)}
            </p>
            <p className="mt-1 text-[10px] text-muted-foreground">
              Mean absolute SHAP across the training set.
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
            <p className="font-mono text-2xl font-semibold">{testMetrics.mcc.toFixed(3)}</p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
              Scaffold test set · {testMetrics.n} molecules · threshold{" "}
              {testMetrics.threshold.toFixed(2)}.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="bg-card/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <BarChart3 className="size-4 text-primary" />
              Global descriptor importance
            </CardTitle>
            <CardDescription>
              Mean absolute SHAP (coefficient × deviation from the training
              mean) across the classification training set. Descriptors are
              scaled; values are not directly comparable to raw units.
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
              Global Morgan-bit importance
            </CardTitle>
            <CardDescription>
              Top fingerprint bits by mean absolute SHAP. Bit-to-substructure
              mapping is scheduled for S9; treat bit indices as model features,
              not chemical mechanisms.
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
            <p className="font-medium text-foreground">Exact, but linear</p>
            <p className="mt-1">
              Shapley values are exact for a linear model. They explain the
              model, not the biology.
            </p>
          </div>
          <div className="rounded-lg border border-border/50 bg-background/30 p-3">
            <p className="font-medium text-foreground">Global vs local</p>
            <p className="mt-1">
              This page shows average behaviour. Open the QSAR workspace to see
              a single molecule&apos;s positive and negative contributions.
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
            What changes for tree ensembles
          </CardTitle>
          <CardDescription>
            The current explanation is exact because the deployed model is
            linear. Tree models will require TreeSHAP; neural models will
            require an approximate method.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-[11px] leading-relaxed text-muted-foreground">
          <p>
            <span className="text-foreground">TreeSHAP</span> — exact for tree
            ensembles, exported with the model or implemented in TypeScript.
          </p>
          <p>
            <span className="text-foreground">Fingerprint attribution</span> —
            map top Morgan bits to substructures with RDKit.js so the
            explanation is chemical, not just a bit index.
          </p>
          <p>
            <span className="text-foreground">Applicability domain</span> —
            explanations are only meaningful inside the training chemical space;
            out-of-domain molecules are flagged separately.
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
