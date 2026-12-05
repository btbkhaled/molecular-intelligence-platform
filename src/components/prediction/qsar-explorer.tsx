"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Check,
  Clock3,
  Cpu,
  FlaskConical,
  GitCompareArrows,
  Info,
  Loader2,
  ShieldAlert,
  Target,
  TrendingUp,
} from "lucide-react";
import { useTheme } from "next-themes";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { moleculeExamples } from "@/lib/chem/examples";
import { recolorMoleculeSvg } from "@/lib/chem/svg";
import { useRDKit } from "@/lib/chem/use-rdkit";
import {
  loadTreeQsar,
  predictTree,
  type TreeQsar,
} from "@/lib/ml/onnx-qsar";
import {
  adLabel,
  buildFeatureVector,
  computeApplicabilityDomain,
  loadQsarModel,
  loadTrainingFingerprints,
  morganBitsFromBytes,
  predictClassification,
  predictRegression,
  scaledDescriptors,
  topContributions,
  type ApplicabilityDomain,
  type Contribution,
  type QsarModel,
} from "@/lib/ml/qsar";
import { cn, formatNumber } from "@/lib/utils";

type QsarResult = {
  canonicalSmiles: string;
  svg: string;
  rawDescriptors: Record<string, number>;
  probability: number;
  rawProbability: number | null;
  pIC50: number;
  ad: ApplicabilityDomain;
  contributions: { descriptors: Contribution[]; bits: Contribution[] };
  engine: "tree" | "linear";
  interval: { low: number; high: number; coverage: number } | null;
  conformalStatus: "confident-active" | "confident-inactive" | "uncertain" | "empty" | null;
};

export function QsarExplorer({ initialSmiles }: { initialSmiles?: string }) {
  const { status: rdkitStatus, rdkit, error: rdkitError } = useRDKit();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== "light";

  const [input, setInput] = React.useState(initialSmiles ?? "");
  const [model, setModel] = React.useState<QsarModel | null>(null);
  const [trainingFingerprints, setTrainingFingerprints] = React.useState<Uint8Array | null>(null);
  const [artifactError, setArtifactError] = React.useState<string | null>(null);
  const [tree, setTree] = React.useState<TreeQsar | null>(null);
  const [treeError, setTreeError] = React.useState<string | null>(null);
  const [treeLoading, setTreeLoading] = React.useState(true);
  const [result, setResult] = React.useState<QsarResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const didAutoRun = React.useRef(false);

  React.useEffect(() => {
    let active = true;

    loadQsarModel()
      .then(async (loadedModel) => {
        const fingerprints = await loadTrainingFingerprints(loadedModel);
        if (active) {
          setModel(loadedModel);
          setTrainingFingerprints(fingerprints);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setArtifactError(
            cause instanceof Error ? cause.message : "Unable to load the QSAR artifacts.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    let active = true;

    loadTreeQsar()
      .then((loadedTree) => {
        if (active) setTree(loadedTree);
      })
      .catch((cause: unknown) => {
        if (active) {
          setTreeError(
            cause instanceof Error
              ? cause.message
              : "Tree model unavailable; using the linear baseline.",
          );
        }
      })
      .finally(() => {
        if (active) setTreeLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const analyze = React.useCallback(
    async (value: string) => {
      if (!rdkit || !model || !trainingFingerprints) return;

      const trimmed = value.trim();
      if (!trimmed) {
        setError("Enter a SMILES string first.");
        return;
      }

      setIsAnalyzing(true);
      setError(null);
      await new Promise((resolve) => setTimeout(resolve, 0));

      let mol: ReturnType<typeof rdkit.get_mol> = null;

      try {
        mol = rdkit.get_mol(trimmed);
        if (!mol) {
          throw new Error("RDKit could not parse this structure.");
        }
        if (!mol.is_valid()) {
          throw new Error("The structure is chemically invalid according to RDKit.");
        }

        const rawDescriptors = JSON.parse(mol.get_descriptors()) as Record<string, number>;
        const descriptorValues = model.features.descriptors.map((spec) =>
          Number(rawDescriptors[spec.key] ?? 0),
        );

        const morganBytes = mol.get_morgan_fp_as_uint8array(
          JSON.stringify({
            radius: model.features.morgan.radius,
            nBits: model.features.morgan.nBits,
          }),
        ) as Uint8Array;

        const morganBits = morganBitsFromBytes(morganBytes, model.features.morgan.nBits);
        const classificationFeatures = buildFeatureVector(
          morganBits,
          scaledDescriptors(descriptorValues, model.classification.scaler),
        );
        const regressionFeatures = buildFeatureVector(
          morganBits,
          scaledDescriptors(descriptorValues, model.regression.scaler),
        );

        const classification = predictClassification(model, classificationFeatures);
        const linearPIC50 = predictRegression(model, regressionFeatures);
        const linearAd = computeApplicabilityDomain(
          morganBytes,
          trainingFingerprints,
          model,
        );
        const contributions = topContributions(
          model.classification.coefficients,
          classificationFeatures,
          model.features.descriptors,
          model.features.morgan.nBits,
          model.classification.feature_means,
        );

        let probability = classification.probability;
        let rawProbability: number | null = null;
        let pIC50 = linearPIC50;
        let ad = linearAd;
        let engine: "tree" | "linear" = "linear";
        let interval: QsarResult["interval"] = null;
        let conformalStatus: QsarResult["conformalStatus"] = null;

        if (tree) {
          const treePrediction = await predictTree(tree, morganBytes, descriptorValues);
          probability = treePrediction.probability;
          rawProbability = treePrediction.rawProbability;
          pIC50 = treePrediction.pIC50;
          ad = treePrediction.ad;
          interval = treePrediction.interval;
          conformalStatus = treePrediction.conformalStatus;
          engine = "tree";
        }

        setResult({
          canonicalSmiles: mol.get_smiles(),
          svg: mol.get_svg(560, 380),
          rawDescriptors,
          probability,
          rawProbability,
          pIC50,
          ad,
          contributions,
          engine,
          interval,
          conformalStatus,
        });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Unable to run the QSAR model.");
        setResult(null);
      } finally {
        mol?.delete();
        setIsAnalyzing(false);
      }
    },
    [rdkit, model, trainingFingerprints, tree],
  );

  React.useEffect(() => {
    if (
      rdkitStatus !== "ready" ||
      !rdkit ||
      !model ||
      !trainingFingerprints ||
      treeLoading ||
      !initialSmiles ||
      didAutoRun.current
    ) {
      return;
    }
    didAutoRun.current = true;
    setInput(initialSmiles);
    void analyze(initialSmiles);
  }, [rdkitStatus, rdkit, model, trainingFingerprints, treeLoading, initialSmiles, analyze]);

  const isReady = rdkitStatus === "ready" && Boolean(model) && Boolean(trainingFingerprints);
  const decisionThreshold =
    tree?.spec.classification.decision_threshold ??
    model?.classification.decision_threshold ??
    0.5;
  const activeClassificationMetrics = tree
    ? tree.spec.classification.metrics
    : model?.classification.metrics.scaffold.test;
  const activeRegressionMetrics = tree
    ? tree.spec.regression.metrics
    : model?.regression.metrics.scaffold.test;
  const adCount = tree?.spec.applicability_domain.count ?? model?.applicability_domain.count ?? 0;
  const adIn =
    tree?.spec.applicability_domain.in_domain_threshold ??
    model?.applicability_domain.in_domain_threshold ??
    0;
  const adOut =
    tree?.spec.applicability_domain.out_domain_threshold ??
    model?.applicability_domain.out_domain_threshold ??
    0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5 border-primary/20 bg-primary/5 text-primary">
              <Target className="size-3" />
              {tree ? "QSAR tree model" : "QSAR baseline"}
            </Badge>
            <Badge variant="success" className="gap-1.5">
              <Check className="size-3" />
              Live
            </Badge>
            <Badge variant={tree ? "success" : "secondary"} className="gap-1.5 font-mono text-[10px]">
              {tree ? <Cpu className="size-3" /> : <Activity className="size-3" />}
              {tree ? "XGBoost + LightGBM ONNX" : "Linear baseline"}
            </Badge>
            <Badge variant="outline" className="font-mono text-[10px]">
              EGFR · CHEMBL203
            </Badge>
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            QSAR Engine
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {tree
              ? "Live XGBoost classifier and LightGBM regressor running locally through ONNX Runtime Web. Trained on Morgan fingerprints plus RDKit descriptors and validated on a Murcko scaffold split."
              : "A live baseline for EGFR pIC50 regression and active/inactive classification. Logistic regression and ridge regression on Morgan fingerprints plus RDKit descriptors, validated on a Murcko scaffold split."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={isReady ? "success" : "warning"} className="gap-1.5">
            {isReady ? <Check className="size-3" /> : <Loader2 className="size-3 animate-spin" />}
            {isReady
              ? tree
                ? "Tree model ready"
                : treeLoading
                  ? "Linear fallback ready"
                  : "Linear baseline ready"
              : "Loading model"}
          </Badge>
          <Badge variant="warning" className="gap-1.5">
            <ShieldAlert className="size-3" />
            Research use only
          </Badge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[420px_1fr] lg:items-start">
        <div className="space-y-4 lg:sticky lg:top-24">
          <Card className="bg-card/70">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <FlaskConical className="size-4 text-primary" />
                Predict a molecule
              </CardTitle>
              <CardDescription>
                The model runs locally in your browser. The structure is not
                uploaded.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Paste a SMILES string…"
                className="min-h-[132px] resize-y font-mono text-xs leading-relaxed"
                spellCheck={false}
              />
              <Button
                type="button"
                className="w-full"
                onClick={() => void analyze(input)}
                disabled={!isReady || isAnalyzing}
              >
                {isAnalyzing ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Target className="size-4" />
                )}
                {isAnalyzing ? "Running model…" : "Predict EGFR activity"}
              </Button>

              {rdkitError && <InlineError message={rdkitError.message} />}
              {artifactError && <InlineError message={artifactError} />}
              {treeError && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-[11px] text-muted-foreground">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
                  <span>{treeError} The linear baseline is used instead.</span>
                </div>
              )}
              {error && <InlineError message={error} />}

              {!isReady && !artifactError && (
                <div className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                  Loading the QSAR model and applicability-domain fingerprints…
                </div>
              )}
              {isReady && treeLoading && (
                <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin text-primary" />
                  Loading ONNX tree models and WASM runtime…
                </div>
              )}

              <Separator />

              <div>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
                  Try an example
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {moleculeExamples.map((example) => (
                    <button
                      key={example.name}
                      type="button"
                      onClick={() => {
                        setInput(example.smiles);
                        void analyze(example.smiles);
                      }}
                      className="rounded-full border border-border/70 bg-background/40 px-2.5 py-1 text-[10px] text-muted-foreground transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-primary"
                    >
                      {example.name}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/40">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-xs">
                <Info className="size-3.5 text-muted-foreground" />
                Model provenance
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[11px] leading-relaxed text-muted-foreground">
              <p>
                <span className="text-foreground">Model</span> —{" "}
                {tree
                  ? `${tree.spec.classification.name} + ${tree.spec.regression.name} (ONNX)`
                  : `${model?.model.name ?? "EGFR QSAR baseline"} ${model?.model.version ?? "0.1.0-baseline"}`}
              </p>
              <p>
                <span className="text-foreground">Training</span> —{" "}
                {tree
                  ? `${formatNumber(tree.spec.classification.training.n_train)} classification / ${formatNumber(tree.spec.regression.training.n_train)} regression molecules`
                  : `${model ? formatNumber(model.classification.training.n_train) : "—"} molecules`}
                , Morgan {tree?.spec.features.morgan.nBits ?? model?.features.morgan.nBits ?? 2048} bits +{" "}
                {tree?.spec.features.descriptors.length ?? model?.features.descriptors.length ?? 12} descriptors.
              </p>
              <p>
                <span className="text-foreground">Split</span> — Murcko scaffold,
                80/10/10, seed 42.
              </p>
              <p>
                <span className="text-foreground">Decision threshold</span> —{" "}
                {decisionThreshold.toFixed(2)}, selected on validation: highest
                specificity with sensitivity ≥ 70%.
              </p>
              <p className="text-[10px] text-muted-foreground/70">
                {tree
                  ? "XGBoost + LightGBM are live through ONNX Runtime Web. Conformal intervals, applicability domain and global TreeSHAP are available."
                  : "Linear fallback active. The ONNX tree models are unavailable in this browser session."}
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          {!result ? (
            <Card className="flex min-h-[560px] items-center justify-center border-dashed bg-card/30">
              <div className="max-w-sm px-6 text-center">
                <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
                  <Target className="size-6" strokeWidth={1.5} />
                </div>
                <h3 className="mt-4 text-sm font-semibold">No prediction yet</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Enter a SMILES string or choose an example. The model returns a
                  pIC50 estimate, an active probability, an applicability-domain
                  flag and the features that drove the prediction.
                </p>
                <div className="mt-4 flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground/70">
                  {tree ? <Cpu className="size-3" /> : <BarChart3 className="size-3" />}
                  {tree ? "XGBoost + LightGBM" : "Logistic + Ridge"}
                  <span className="text-border">·</span>
                  <GitCompareArrows className="size-3" />
                  Scaffold-validated
                </div>
              </div>
            </Card>
          ) : (
            <>
              <Card className="overflow-hidden bg-card/70">
                <CardHeader className="border-b border-border/60 pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-sm">Prediction</CardTitle>
                      <CardDescription className="mt-1 font-mono text-[10px]">
                        {result.engine === "tree" && tree
                          ? `${tree.spec.classification.name} + ${tree.spec.regression.name} · ONNX`
                          : `${model?.model.version} · ${model?.model.split}`}
                      </CardDescription>
                    </div>
                    <Badge variant="warning" className="gap-1.5">
                      <ShieldAlert className="size-3" />
                      Research use only
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-4 p-4 sm:grid-cols-[220px_1fr] sm:items-center">
                  <div
                    className="flex min-h-[180px] items-center justify-center rounded-lg border border-border/50 bg-background/30 p-2 [&_svg]:h-auto [&_svg]:max-h-[200px] [&_svg]:w-full"
                    dangerouslySetInnerHTML={{
                      __html: recolorMoleculeSvg(result.svg, isDark),
                    }}
                  />
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
                      Canonical SMILES
                    </p>
                    <p className="mt-1 break-all font-mono text-[11px] leading-relaxed">
                      {result.canonicalSmiles}
                    </p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                      <MetricBlock
                        label="Predicted pIC50"
                        value={result.pIC50.toFixed(2)}
                        detail={pIC50Band(result.pIC50)}
                        icon={<TrendingUp className="size-3.5" />}
                      />
                      <MetricBlock
                        label="Active probability"
                        value={`${(result.probability * 100).toFixed(1)}%`}
                        detail={
                          result.probability >= decisionThreshold
                            ? `Active ≥ ${decisionThreshold.toFixed(2)}`
                            : `Inactive < ${decisionThreshold.toFixed(2)}`
                        }
                        icon={<Target className="size-3.5" />}
                      />
                      <MetricBlock
                        label="Applicability"
                        value={adLabel(result.ad.status)}
                        detail={`max Tanimoto ${result.ad.maxSimilarity.toFixed(3)}`}
                        icon={<Activity className="size-3.5" />}
                      />
                    </div>
                    {result.engine === "tree" && result.interval && (
                      <div className="mt-3 grid gap-2 rounded-lg border border-primary/15 bg-primary/5 p-2.5 text-[10px] sm:grid-cols-2">
                        <div>
                          <p className="text-muted-foreground">
                            {(result.interval.coverage * 100).toFixed(0)}% conformal interval
                          </p>
                          <p className="mt-0.5 font-mono text-foreground">
                            {result.interval.low.toFixed(2)} – {result.interval.high.toFixed(2)} pIC50
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Conformal classification</p>
                          <p className="mt-0.5 text-foreground">
                            {conformalStatusLabel(result.conformalStatus)}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
                <Card className="bg-card/70">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">Applicability domain</CardTitle>
                    <CardDescription>
                      Maximum Morgan Tanimoto similarity to the{" "}
                      {formatNumber(adCount)} training molecules.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-muted-foreground">Query similarity</span>
                      <span className="font-mono text-foreground">
                        {result.ad.maxSimilarity.toFixed(3)}
                      </span>
                    </div>
                    <Progress value={result.ad.maxSimilarity * 100} className="h-2" />
                    <div className="grid gap-2 text-[10px] text-muted-foreground sm:grid-cols-2">
                      <div className="rounded-lg border border-border/50 bg-background/30 px-2.5 py-2">
                        <p>In-domain ≥</p>
                        <p className="mt-0.5 font-mono text-foreground">
                          {adIn.toFixed(3)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border/50 bg-background/30 px-2.5 py-2">
                        <p>Borderline ≥</p>
                        <p className="mt-0.5 font-mono text-foreground">
                          {adOut.toFixed(3)}
                        </p>
                      </div>
                    </div>
                    <AdNotice status={result.ad.status} />
                    <p className="text-[9px] leading-relaxed text-muted-foreground/70">
                      Molecules present in the training set have a maximum
                      similarity of 1.000 by construction.
                    </p>
                  </CardContent>
                </Card>

                <Card className="bg-card/70">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">Scaffold test metrics</CardTitle>
                    <CardDescription>
                      Measured on {activeClassificationMetrics?.n ?? "—"} held-out
                      molecules with no scaffold overlap.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <SmallMetric label="ROC-AUC" value={activeClassificationMetrics?.roc_auc} />
                      <SmallMetric label="PR-AUC" value={activeClassificationMetrics?.pr_auc} />
                      <SmallMetric label="MCC" value={activeClassificationMetrics?.mcc} />
                      <SmallMetric label="Brier" value={activeClassificationMetrics?.brier} />
                      <SmallMetric label="Specificity" value={activeClassificationMetrics?.specificity} />
                      <SmallMetric label="F1" value={activeClassificationMetrics?.f1} />
                      <SmallMetric label="RMSE (pIC50)" value={activeRegressionMetrics?.rmse} />
                      <SmallMetric label="R²" value={activeRegressionMetrics?.r2} />
                    </div>
                    <p className="rounded-md border border-amber-500/20 bg-amber-500/5 px-2.5 py-2 text-[10px] leading-relaxed text-muted-foreground">
                      Screening threshold {decisionThreshold.toFixed(2)}: test specificity{" "}
                      {((activeClassificationMetrics?.specificity ?? 0) * 100).toFixed(1)}%,
                      recall{" "}
                      {((activeClassificationMetrics?.recall ?? 0) * 100).toFixed(1)}%.
                      The threshold trades false positives against missed actives;
                      use the calibrated probability with the applicability domain.
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card className="bg-card/70">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Why this prediction?</CardTitle>
                  <CardDescription>
                    {result.engine === "tree"
                      ? "Local contributions come from the linear baseline as an interpretable surrogate: coefficient × (feature value − training mean). Global TreeSHAP for the deployed XGBoost classifier is on the Explainability page."
                      : "Linear SHAP: coefficient × (feature value − training mean) for the classification model. Positive values push toward active; negative values push toward inactive."}
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-6 lg:grid-cols-2">
                  <ContributionList
                    title="Top descriptors"
                    items={result.contributions.descriptors}
                    rawDescriptors={result.rawDescriptors}
                    specs={model?.features.descriptors ?? []}
                  />
                  <ContributionList
                    title="Top Morgan bits"
                    items={result.contributions.bits}
                    rawDescriptors={result.rawDescriptors}
                    specs={model?.features.descriptors ?? []}
                  />
                </CardContent>
              </Card>

              <Card className="border-amber-500/20 bg-amber-500/5">
                <CardContent className="flex flex-col gap-2 p-4 text-[11px] leading-relaxed text-muted-foreground sm:flex-row sm:items-start">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
                  <div>
                    <p className="font-medium text-amber-600 dark:text-amber-300">
                      Baseline, ligand-based model
                    </p>
                    <p className="mt-1">
                      The model does not see the protein, ATP concentration or
                      binding mode. It is trained on heterogeneous ChEMBL assays.
                      Use the applicability domain and uncertainty, and treat the
                      output as a hypothesis for experimental follow-up.
                    </p>
                  </div>
                </CardContent>
              </Card>

              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link href={`/similarity?smiles=${encodeURIComponent(result.canonicalSmiles)}`}>
                    <GitCompareArrows className="size-3.5" />
                    Similar compounds
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link href={`/explorer?smiles=${encodeURIComponent(result.canonicalSmiles)}`}>
                    <FlaskConical className="size-3.5" />
                    Full molecular profile
                  </Link>
                </Button>
                <Button asChild size="sm" variant="ghost">
                  <Link href="/methodology">
                    Methodology
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function InlineError({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-600 dark:text-rose-300">
      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function MetricBlock({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border/50 bg-background/30 p-3">
      <div className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.12em] text-muted-foreground/70">
        {icon}
        {label}
      </div>
      <p className="mt-1 font-mono text-xl font-semibold tracking-tight text-foreground">{value}</p>
      <p className="mt-0.5 text-[10px] text-muted-foreground">{detail}</p>
    </div>
  );
}

function SmallMetric({ label, value }: { label: string; value?: number }) {
  return (
    <div className="rounded-lg border border-border/50 bg-background/30 px-2.5 py-2">
      <p className="text-[9px] uppercase tracking-[0.1em] text-muted-foreground/70">{label}</p>
      <p className="mt-0.5 font-mono text-sm text-foreground">
        {typeof value === "number" ? value.toFixed(3) : "—"}
      </p>
    </div>
  );
}

function ContributionList({
  title,
  items,
  rawDescriptors,
  specs,
}: {
  title: string;
  items: Contribution[];
  rawDescriptors: Record<string, number>;
  specs: { key: string; label: string; digits: number }[];
}) {
  const max = Math.max(...items.map((item) => Math.abs(item.contribution)), 1e-9);

  return (
    <div>
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
        {title}
      </p>
      <div className="space-y-2">
        {items.length === 0 && (
          <p className="text-[11px] text-muted-foreground">No non-zero contribution.</p>
        )}
        {items.map((item) => {
          const spec = specs.find((candidate) => candidate.label === item.label);
          const rawValue = spec ? rawDescriptors[spec.key] : undefined;
          const positive = item.contribution >= 0;
          return (
            <div key={`${item.kind}-${item.index}`} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="truncate text-foreground">
                  {item.label}
                  {typeof rawValue === "number" && (
                    <span className="ml-1.5 font-mono text-muted-foreground">
                      {rawValue.toFixed(spec?.digits ?? 2)}
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    "shrink-0 font-mono",
                    positive ? "text-teal-600 dark:text-teal-300" : "text-rose-600 dark:text-rose-300",
                  )}
                >
                  {positive ? "+" : ""}
                  {item.contribution.toFixed(3)}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                <div
                  className={cn(
                    "h-full rounded-full",
                    positive ? "bg-teal-500" : "bg-rose-500",
                  )}
                  style={{ width: `${(Math.abs(item.contribution) / max) * 100}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AdNotice({ status }: { status: ApplicabilityDomain["status"] }) {
  if (status === "in-domain") {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-[10px] leading-relaxed text-muted-foreground">
        <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-500" />
        The query is inside the training chemical space. The prediction is still a
        hypothesis, not an experimental result.
      </div>
    );
  }

  if (status === "borderline") {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-[10px] leading-relaxed text-muted-foreground">
        <Clock3 className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
        The query is near the edge of the training chemical space. Interpret the
        prediction with additional caution.
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2 rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-[10px] leading-relaxed text-muted-foreground">
      <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-rose-500" />
      The query is outside the training chemical space. The prediction should not
      be used for prioritization without independent evidence.
    </div>
  );
}

function pIC50Band(value: number) {
  if (value >= 6) return "Predicted active range";
  if (value <= 5.5) return "Predicted inactive range";
  return "Intermediate range";
}

function conformalStatusLabel(
  status: "confident-active" | "confident-inactive" | "uncertain" | "empty" | null,
) {
  switch (status) {
    case "confident-active":
      return "Confident active";
    case "confident-inactive":
      return "Confident inactive";
    case "uncertain":
      return "Uncertain (both labels in the set)";
    case "empty":
      return "Abstain (empty set)";
    default:
      return "Not available";
  }
}
