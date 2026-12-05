import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ArrowRight, BarChart3, Check, Database, FlaskConical, GitCompareArrows, Target } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

import admetSummary from "../../../../public/data/admet_summary.json";
import qsarBaseline from "../../../../public/data/qsar_baseline_summary.json";
import qsarBenchmark from "../../../../public/data/qsar_benchmark_summary.json";

export const metadata: Metadata = {
  title: "Benchmark Center",
  description:
    "Model comparisons, validation splits, calibration and dataset audits for the Molecular Intelligence Platform.",
};

const baselineClassification = qsarBaseline.classification.scaffold.test;
const baselineRegression = qsarBaseline.regression.scaffold.test;

const classificationRows = Object.entries(qsarBenchmark.classification.scaffold).map(
  ([model, result]) => ({
    model,
    role:
      model === "LogisticRegression"
        ? "Linear fallback"
        : model === "XGBoost"
          ? "Deployed classifier"
          : model === "Dummy"
            ? "Minimum baseline"
            : "Benchmark",
    metrics: result.test,
  }),
);

const regressionRows = Object.entries(qsarBenchmark.regression.scaffold).map(
  ([model, result]) => ({
    model,
    role:
      model === "RandomForest"
        ? "Best scaffold · 74 MB ONNX"
        : model === "LightGBM"
          ? "Deployed regressor"
          : "Benchmark",
    metrics: result.test,
  }),
);

const externalPredictions = qsarBenchmark.regression.scaffold.RandomForest.external;

const admetRows = admetSummary.endpoints.map((endpoint) => ({
  endpoint: endpoint.name,
  task: endpoint.task === "classification" ? "Classification" : "Regression",
  metric:
    endpoint.task === "classification"
      ? `ROC-AUC ${endpoint.metrics.roc_auc?.toFixed(3) ?? "—"} · MCC ${endpoint.metrics.mcc?.toFixed(3) ?? "—"}`
      : `RMSE ${endpoint.metrics.rmse?.toFixed(3) ?? "—"} · R² ${endpoint.metrics.r2?.toFixed(3) ?? "—"}`,
  status: "Measured",
}));

const auditRows = [
  {
    target: "EGFR",
    id: "CHEMBL203",
    records: "19,378",
    molecules: "6,557",
    scaffolds: "2,432",
    role: "Primary",
    status: "GO",
  },
  {
    target: "Acetylcholinesterase",
    id: "CHEMBL220",
    records: "7,275",
    molecules: "—",
    scaffolds: "—",
    role: "Fallback",
    status: "Not needed",
  },
  {
    target: "HIV-1 protease",
    id: "CHEMBL243",
    records: "3,107",
    molecules: "—",
    scaffolds: "—",
    role: "Fallback",
    status: "Not needed",
  },
];

export default function BenchmarksPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5 border-primary/20 bg-primary/5 text-primary">
              <BarChart3 className="size-3" />
              Benchmark Center
            </Badge>
            <Badge variant="success" className="gap-1.5">
              <GitCompareArrows className="size-3" />
              S1 complete · GO
            </Badge>
            <Badge variant="secondary" className="font-mono text-[10px]">
              QSAR benchmark v1
            </Badge>
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            Results, not placeholders.
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Measured metrics from the S1 audit, the six-model QSAR benchmark and
            five ADMET endpoints. New endpoints appear only after their gate
            produces a reproducible artifact.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/methodology">
            Validation protocol
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="border-primary/20 bg-primary/5 lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Database className="size-4 text-primary" />
              Dataset audit — live ChEMBL counts
            </CardTitle>
            <CardDescription>
              ChEMBL_37 · activity records retrieved on 4 December 2026. The
              EGFR audit passed the S1 gate; fallback targets were not needed.
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead>
                <tr className="border-b border-border/60 text-[10px] uppercase tracking-[0.12em] text-muted-foreground/70">
                  <th className="pb-2 pr-4 font-medium">Target</th>
                  <th className="pb-2 pr-4 font-medium">ChEMBL ID</th>
                  <th className="pb-2 pr-4 font-medium">IC50 records</th>
                  <th className="pb-2 pr-4 font-medium">Unique molecules</th>
                  <th className="pb-2 pr-4 font-medium">Scaffolds</th>
                  <th className="pb-2 pr-4 font-medium">Role</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {auditRows.map((row) => (
                  <tr key={row.id} className="border-b border-border/40 last:border-b-0">
                    <td className="py-2.5 pr-4 font-medium text-foreground">{row.target}</td>
                    <td className="py-2.5 pr-4 font-mono text-[10px] text-muted-foreground">{row.id}</td>
                    <td className="py-2.5 pr-4 font-mono text-[11px]">{row.records}</td>
                    <td className="py-2.5 pr-4 font-mono text-[11px]">{row.molecules}</td>
                    <td className="py-2.5 pr-4 font-mono text-[11px]">{row.scaffolds}</td>
                    <td className="py-2.5 pr-4 text-muted-foreground">{row.role}</td>
                    <td className="py-2.5">
                      <Badge variant={row.status === "GO" ? "success" : "outline"} className="px-1.5 py-0 text-[9px]">
                        {row.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card className="bg-card/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Target className="size-4 text-primary" />
              Primary endpoint
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-[11px] text-muted-foreground">
            <div className="flex items-center justify-between">
              <span>Decision</span>
              <Badge variant="success" className="px-1.5 py-0 text-[9px]">GO</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>Target</span>
              <span className="font-mono text-foreground">EGFR · CHEMBL203</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Measure</span>
              <span className="font-mono text-foreground">IC50 → pIC50</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Unique molecules</span>
              <span className="font-mono text-foreground">6,557</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Murcko scaffolds</span>
              <span className="font-mono text-foreground">2,432</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Class balance</span>
              <span className="font-mono text-foreground">5,073 / 1,000</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Primary split</span>
              <span className="font-mono text-foreground">Murcko scaffold</span>
            </div>
            <div className="flex items-center justify-between">
              <span>External test</span>
              <span className="font-mono text-foreground">6 approved drugs</span>
            </div>
            <Separator />
            <p className="text-[10px] leading-relaxed">
              The audit passed all gate criteria after extending the inactive
              band to pIC50 ≤ 5.5. The original ≤ 5.0 definition remains a
              sensitivity analysis with 413 inactive molecules.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-primary/20 bg-primary/5">
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Check className="size-4 text-primary" />
                Linear fallback — logistic regression + ridge
              </CardTitle>
              <CardDescription>
                Measured on the scaffold test set ({baselineClassification.n} molecules,{" "}
                {(baselineClassification.prevalence * 100).toFixed(1)}% active). Still
                live as a fallback and as the linear SHAP surrogate for the tree model.
              </CardDescription>
            </div>
            <Badge variant="success" className="w-fit gap-1.5">
              <Check className="size-3" />
              Measured
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
          <SmallMetric label="ROC-AUC" value={baselineClassification.roc_auc} />
          <SmallMetric label="PR-AUC" value={baselineClassification.pr_auc} />
          <SmallMetric label="MCC" value={baselineClassification.mcc} />
          <SmallMetric label="Brier" value={baselineClassification.brier} />
          <SmallMetric label="MAE (pIC50)" value={baselineRegression.mae} />
          <SmallMetric label="RMSE (pIC50)" value={baselineRegression.rmse} />
          <SmallMetric label="R²" value={baselineRegression.r2} />
          <SmallMetric label="Spearman" value={baselineRegression.spearman} />
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="bg-card/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <FlaskConical className="size-4 text-primary" />
              QSAR benchmark matrix
            </CardTitle>
            <CardDescription>
              Six models on the same Murcko scaffold split. XGBoost is deployed
              through ONNX; logistic regression remains the linear fallback.
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-border/60 text-[10px] uppercase tracking-[0.12em] text-muted-foreground/70">
                  <th className="pb-2 pr-4 font-medium">Model</th>
                  <th className="pb-2 pr-4 font-medium">ROC-AUC</th>
                  <th className="pb-2 pr-4 font-medium">PR-AUC</th>
                  <th className="pb-2 pr-4 font-medium">MCC</th>
                  <th className="pb-2 pr-4 font-medium">Recall</th>
                  <th className="pb-2 font-medium">Specificity</th>
                </tr>
              </thead>
              <tbody>
                {classificationRows.map((row) => (
                  <tr key={row.model} className="border-b border-border/40 last:border-b-0">
                    <td className="py-2.5 pr-4">
                      <p className="font-medium text-foreground">{row.model}</p>
                      <p className="text-[9px] text-muted-foreground">{row.role}</p>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-muted-foreground">
                      {row.metrics.roc_auc.toFixed(3)}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-muted-foreground">
                      {row.metrics.pr_auc.toFixed(3)}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-muted-foreground">
                      {row.metrics.mcc.toFixed(3)}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-muted-foreground">
                      {row.metrics.recall.toFixed(3)}
                    </td>
                    <td className="py-2.5 font-mono text-muted-foreground">
                      {row.metrics.specificity.toFixed(3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
              Scaffold test set · decision threshold selected on validation with
              sensitivity ≥ 70%. Random-split results are more optimistic and
              are reported in the model card.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Activity className="size-4 text-primary" />
              ADMET endpoint matrix
            </CardTitle>
            <CardDescription>
              Five endpoint-specific LightGBM models on official TDC splits. The
              hERG dataset is small; its metrics carry a small-data caveat.
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead>
                <tr className="border-b border-border/60 text-[10px] uppercase tracking-[0.12em] text-muted-foreground/70">
                  <th className="pb-2 pr-4 font-medium">Endpoint</th>
                  <th className="pb-2 pr-4 font-medium">Task</th>
                  <th className="pb-2 pr-4 font-medium">Primary metrics</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {admetRows.map((row) => (
                  <tr key={row.endpoint} className="border-b border-border/40 last:border-b-0">
                    <td className="py-2.5 pr-4 font-mono text-[10px] font-medium text-foreground">{row.endpoint}</td>
                    <td className="py-2.5 pr-4 text-muted-foreground">{row.task}</td>
                    <td className="py-2.5 pr-4 text-[10px] text-muted-foreground">{row.metric}</td>
                    <td className="py-2.5">
                      <Badge
                        variant={row.status === "Measured" ? "success" : "outline"}
                        className="px-1.5 py-0 text-[9px]"
                      >
                        {row.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <Card className="bg-card/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <BarChart3 className="size-4 text-primary" />
              Regression — scaffold split
            </CardTitle>
            <CardDescription>
              Same features and splits as the classification benchmark. Random
              Forest is the best scaffold regressor.
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="border-b border-border/60 text-[10px] uppercase tracking-[0.12em] text-muted-foreground/70">
                  <th className="pb-2 pr-4 font-medium">Model</th>
                  <th className="pb-2 pr-4 font-medium">MAE</th>
                  <th className="pb-2 pr-4 font-medium">RMSE</th>
                  <th className="pb-2 pr-4 font-medium">R²</th>
                  <th className="pb-2 font-medium">Spearman</th>
                </tr>
              </thead>
              <tbody>
                {regressionRows.map((row) => (
                  <tr key={row.model} className="border-b border-border/40 last:border-b-0">
                    <td className="py-2.5 pr-4">
                      <p className="font-medium text-foreground">{row.model}</p>
                      <p className="text-[9px] text-muted-foreground">{row.role}</p>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-muted-foreground">
                      {row.metrics.mae.toFixed(3)}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-muted-foreground">
                      {row.metrics.rmse.toFixed(3)}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-muted-foreground">
                      {row.metrics.r2.toFixed(3)}
                    </td>
                    <td className="py-2.5 font-mono text-muted-foreground">
                      {typeof row.metrics.spearman === "number"
                        ? row.metrics.spearman.toFixed(3)
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card className="bg-card/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Target className="size-4 text-primary" />
              External drug holdout
            </CardTitle>
            <CardDescription>
              Six approved EGFR inhibitors held out from all splits. Random
              Forest regression predictions; descriptive only.
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-xs">
              <thead>
                <tr className="border-b border-border/60 text-[10px] uppercase tracking-[0.12em] text-muted-foreground/70">
                  <th className="pb-2 pr-3 font-medium">Drug</th>
                  <th className="pb-2 pr-3 font-medium">Observed</th>
                  <th className="pb-2 pr-3 font-medium">Predicted</th>
                  <th className="pb-2 font-medium">Δ</th>
                </tr>
              </thead>
              <tbody>
                {externalPredictions.map((item) => (
                  <tr key={item.id} className="border-b border-border/40 last:border-b-0">
                    <td className="py-2 pr-3 text-[10px] text-foreground">{item.name}</td>
                    <td className="py-2 pr-3 font-mono text-[10px]">
                      {item.observed_pIC50.toFixed(2)}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[10px]">
                      {item.predicted_pIC50.toFixed(2)}
                    </td>
                    <td
                      className={
                        Math.abs(item.error) > 1
                          ? "py-2 font-mono text-[10px] text-rose-600 dark:text-rose-300"
                          : "py-2 font-mono text-[10px] text-muted-foreground"
                      }
                    >
                      {item.error > 0 ? "+" : ""}
                      {item.error.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
              Mobocertinib (observed 10.65) is strongly underpredicted. This is a
              useful external failure mode, not a hidden result.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-amber-500/20 bg-amber-500/5">
        <CardContent className="flex flex-col gap-2 p-4 text-[11px] leading-relaxed text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            <span className="font-medium text-amber-600 dark:text-amber-300">No fabricated results.</span>{" "}
            Every displayed row is measured. The hERG endpoint is small and its
            metrics carry a small-data caveat.
          </p>
          <Button asChild size="sm" variant="outline">
            <Link href="/explorer">
              <FlaskConical className="size-3.5" />
              Explore a molecule
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function SmallMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border/50 bg-background/40 px-2.5 py-2">
      <p className="text-[9px] uppercase tracking-[0.1em] text-muted-foreground/70">{label}</p>
      <p className="mt-0.5 font-mono text-sm text-foreground">{value.toFixed(3)}</p>
    </div>
  );
}
