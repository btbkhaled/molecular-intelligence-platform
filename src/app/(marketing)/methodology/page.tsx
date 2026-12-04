import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Check,
  Database,
  GitCompareArrows,
  ShieldCheck,
  Target,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export const metadata: Metadata = {
  title: "Methodology",
  description:
    "The scientific protocol behind the Molecular Intelligence Platform: endpoint definition, splits, metrics, applicability domain and limitations.",
};

const endpointRows = [
  ["Target", "EGFR wild-type, CHEMBL203"],
  ["Activity", "IC50 with pChEMBL value, standard_flag=1, exact relation"],
  ["Assays", "Biochemical single-protein, confidence ≥ 8, no mutants, no cell-based"],
  ["Deduplication", "Standardized InChIKey; median pIC50 per molecule; IQR flag"],
  ["Classification", "Active pIC50 ≥ 6.0; inactive ≤ 5.0; intermediate excluded"],
  ["Regression", "All exact pIC50 values after deduplication"],
];

const splitRows = [
  {
    split: "Random",
    purpose: "Classical baseline",
    risk: "Optimistic: close analogues can leak across folds",
    icon: BarChart3,
  },
  {
    split: "Scaffold",
    purpose: "Primary generalization estimate",
    risk: "Harder, but closer to prospective chemistry",
    icon: GitCompareArrows,
  },
  {
    split: "External",
    purpose: "Approved-drug holdout and temporal holdout",
    risk: "Small but independent; never used for tuning",
    icon: ShieldCheck,
  },
];

export default function MethodologyPage() {
  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-3xl">
        <Badge variant="outline" className="gap-1.5 border-primary/20 bg-primary/5 text-primary">
          <Target className="size-3" />
          Scientific protocol
        </Badge>
        <h1 className="mt-4 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
          How the platform earns the right to make a prediction.
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
          The methodology is deliberately conservative. One target, one
          endpoint, a frozen dataset definition and three validation views.
          Every number shown in the application must be reproducible from a
          manifest and a seed.
        </p>
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        <Card className="bg-card/60">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-xs">
              <Database className="size-4 text-primary" />
              Primary source
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-sm text-foreground">ChEMBL · CHEMBL203</p>
            <p className="mt-1 text-[11px] text-muted-foreground">EGFR wild-type human</p>
          </CardContent>
        </Card>
        <Card className="bg-card/60">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-xs">
              <GitCompareArrows className="size-4 text-primary" />
              Primary split
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-sm text-foreground">Murcko scaffold</p>
            <p className="mt-1 text-[11px] text-muted-foreground">Grouped, no scaffold overlap</p>
          </CardContent>
        </Card>
        <Card className="bg-card/60">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-xs">
              <ShieldCheck className="size-4 text-primary" />
              Trust layer
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-sm text-foreground">AD + uncertainty</p>
            <p className="mt-1 text-[11px] text-muted-foreground">Every prediction is flagged</p>
          </CardContent>
        </Card>
      </div>

      <section className="mt-12">
        <h2 className="text-xl font-semibold tracking-tight">1. Endpoint definition</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          QSAR starts with a decision, not an algorithm. The endpoint is frozen
          before training and must be identical for every model in the
          benchmark.
        </p>
        <div className="mt-4 overflow-hidden rounded-xl border border-border/70 bg-card/60">
          {endpointRows.map(([label, value], index) => (
            <div
              key={label}
              className={`grid gap-2 px-4 py-3 text-xs sm:grid-cols-[160px_1fr] sm:gap-6 ${
                index !== endpointRows.length - 1 ? "border-b border-border/40" : ""
              }`}
            >
              <span className="font-medium text-foreground">{label}</span>
              <span className="text-muted-foreground">{value}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-semibold tracking-tight">2. Validation strategy</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          A single random split is not enough. The benchmark reports all three
          views, and the scaffold split is the primary estimate.
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {splitRows.map((row) => {
            const Icon = row.icon;
            return (
              <Card key={row.split} className="bg-card/60">
                <CardHeader className="pb-2">
                  <span className="grid size-9 place-items-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
                    <Icon className="size-4" />
                  </span>
                  <CardTitle className="mt-2 text-sm">{row.split}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-[11px] font-medium text-foreground">{row.purpose}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{row.risk}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-semibold tracking-tight">3. Metrics we report</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Card className="bg-card/60">
            <CardHeader>
              <CardTitle className="text-sm">Classification</CardTitle>
              <CardDescription>Activity and ADMET endpoints</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-[11px] text-muted-foreground">
              <p><span className="text-foreground">ROC-AUC</span> — ranking across thresholds.</p>
              <p><span className="text-foreground">PR-AUC</span> — performance under class imbalance.</p>
              <p><span className="text-foreground">MCC</span> — balanced summary of the confusion matrix.</p>
              <p><span className="text-foreground">Calibration</span> — Brier score, ECE and reliability curves.</p>
              <p><span className="text-foreground">Sensitivity / specificity</span> — operational trade-offs.</p>
            </CardContent>
          </Card>
          <Card className="bg-card/60">
            <CardHeader>
              <CardTitle className="text-sm">Regression</CardTitle>
              <CardDescription>pIC50 and ADMET continuous endpoints</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-[11px] text-muted-foreground">
              <p><span className="text-foreground">MAE</span> — average absolute error in pIC50 units.</p>
              <p><span className="text-foreground">RMSE</span> — penalizes large errors.</p>
              <p><span className="text-foreground">R²</span> — explained variance.</p>
              <p><span className="text-foreground">Pearson / Spearman</span> — linear and rank correlation.</p>
              <p><span className="text-foreground">Interval coverage</span> — empirical validity of uncertainty.</p>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-semibold tracking-tight">4. Applicability domain and uncertainty</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Card className="bg-card/60">
            <CardHeader>
              <CardTitle className="text-sm">Applicability domain</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[11px] leading-relaxed text-muted-foreground">
              <p>
                Each prediction receives a three-level flag: in-domain,
                borderline or out-of-domain. The flag combines maximum Tanimoto
                similarity to the training set with distance in descriptor
                space.
              </p>
              <p>
                Out-of-domain predictions remain visible, but they are never
                presented as reliable estimates.
              </p>
            </CardContent>
          </Card>
          <Card className="bg-card/60">
            <CardHeader>
              <CardTitle className="text-sm">Uncertainty</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[11px] leading-relaxed text-muted-foreground">
              <p>
                Classification probabilities are calibrated on validation data.
                Regression models report prediction intervals; ensemble
                disagreement is shown when multiple models are available.
              </p>
              <p>
                A model probability is not a clinical probability of success.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-semibold tracking-tight">5. What we will not claim</h2>
        <Card className="mt-4 border-amber-500/20 bg-amber-500/5">
          <CardContent className="space-y-3 p-5 text-[12px] leading-relaxed text-muted-foreground">
            <p className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
              <span>
                We will not claim that a predicted active molecule is a drug, a
                clinical candidate or a safer compound.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
              <span>
                We will not present docking scores, QSAR probabilities or ADMET
                predictions as experimental measurements.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
              <span>
                We will not hide out-of-domain or high-uncertainty predictions
                behind a single composite score.
              </span>
            </p>
          </CardContent>
        </Card>
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-semibold tracking-tight">6. Reproducibility contract</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            "Dataset manifest with source, version and SHA256",
            "Frozen split file with seed and scaffold groups",
            "Feature specification and model hyperparameters",
            "Environment lockfile, model card and benchmark artifact",
          ].map((item) => (
            <div key={item} className="flex items-start gap-2 rounded-lg border border-border/60 bg-card/40 p-3">
              <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-500" />
              <span className="text-[10px] leading-relaxed text-muted-foreground">{item}</span>
            </div>
          ))}
        </div>
      </section>

      <Separator className="my-10" />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-xl text-[11px] leading-relaxed text-muted-foreground">
          The protocol follows the OECD QSAR validation principles: a defined
          endpoint, an unambiguous algorithm, a defined applicability domain,
          appropriate performance measures and mechanistic interpretation where
          possible.
        </p>
        <Button asChild>
          <Link href="/references">
            Scientific references
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
