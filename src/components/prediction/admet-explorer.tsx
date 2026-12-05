"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Check,
  Cpu,
  Droplets,
  FlaskConical,
  HeartPulse,
  Loader2,
  Pill,
  ShieldAlert,
  Target,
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
  admetClassificationLabel,
  admetConformalLabel,
  loadAdmet,
  predictAdmet,
  type AdmetModel,
  type AdmetPrediction,
} from "@/lib/ml/admet";
import { adLabel } from "@/lib/ml/qsar";
import { formatNumber } from "@/lib/utils";

type AdmetResult = {
  canonicalSmiles: string;
  svg: string;
  predictions: AdmetPrediction[];
};

const dimensionIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  Absorption: Droplets,
  Metabolism: Pill,
  Toxicity: HeartPulse,
  Distribution: Activity,
  Excretion: Activity,
};

export function AdmetExplorer() {
  const { status: rdkitStatus, rdkit, error: rdkitError } = useRDKit();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== "light";

  const [input, setInput] = React.useState(moleculeExamples[0].smiles);
  const [admet, setAdmet] = React.useState<AdmetModel | null>(null);
  const [admetError, setAdmetError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [result, setResult] = React.useState<AdmetResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    loadAdmet()
      .then((model) => {
        if (active) setAdmet(model);
      })
      .catch((cause: unknown) => {
        if (active) {
          setAdmetError(
            cause instanceof Error ? cause.message : "Unable to load the ADMET models.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const isReady = rdkitStatus === "ready" && Boolean(rdkit) && Boolean(admet);

  const analyze = React.useCallback(
    async (value: string) => {
      if (!rdkit || !admet) return;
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
        if (!mol) throw new Error("RDKit could not parse this structure.");
        if (!mol.is_valid()) {
          throw new Error("The structure is chemically invalid according to RDKit.");
        }

        const rawDescriptors = JSON.parse(mol.get_descriptors()) as Record<string, number>;
        const descriptorValues = admet.spec.features.descriptors.map((spec) =>
          Number(rawDescriptors[spec.key] ?? 0),
        );
        const morganBytes = mol.get_morgan_fp_as_uint8array(
          JSON.stringify({
            radius: admet.spec.features.morgan.radius,
            nBits: admet.spec.features.morgan.nBits,
          }),
        ) as Uint8Array;

        const predictions = await predictAdmet(admet, morganBytes, descriptorValues);
        setResult({
          canonicalSmiles: mol.get_smiles(),
          svg: mol.get_svg(520, 340),
          predictions,
        });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Unable to run ADMET models.");
        setResult(null);
      } finally {
        mol?.delete();
        setIsAnalyzing(false);
      }
    },
    [rdkit, admet],
  );

  const groupedPredictions = React.useMemo(() => {
    if (!result) return [];
    const groups = new Map<string, AdmetPrediction[]>();
    for (const prediction of result.predictions) {
      const group = groups.get(prediction.endpoint.dimension) ?? [];
      group.push(prediction);
      groups.set(prediction.endpoint.dimension, group);
    }
    return Array.from(groups.entries());
  }, [result]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5 border-primary/20 bg-primary/5 text-primary">
              <Activity className="size-3" />
              ADMET engine
            </Badge>
            <Badge variant="success" className="gap-1.5">
              <Check className="size-3" />
              5 endpoints
            </Badge>
            <Badge variant="secondary" className="gap-1.5 font-mono text-[10px]">
              <Cpu className="size-3" />
              ONNX · browser-local
            </Badge>
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            ADMET Engine
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Endpoint-specific LightGBM models for solubility, permeability,
            CYP3A4 inhibition, hERG risk and Ames mutagenicity. Each endpoint has
            its own training set, calibration, applicability domain and model
            metrics.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={isReady ? "success" : admetError ? "danger" : "warning"}>
            {isReady ? "ADMET ready" : admetError ? "ADMET error" : "Loading ADMET"}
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
                Predict an ADMET profile
              </CardTitle>
              <CardDescription>
                The five models run locally in your browser. The structure is not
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
                  <Activity className="size-4" />
                )}
                {isAnalyzing ? "Running endpoints…" : "Predict ADMET profile"}
              </Button>

              {rdkitError && <InlineError message={rdkitError.message} />}
              {admetError && <InlineError message={admetError} />}
              {error && <InlineError message={error} />}
              {loading && !admetError && (
                <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin text-primary" />
                  Loading five ONNX endpoints and the WASM runtime…
                </div>
              )}

              <Separator />

              <div>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
                  Try an example
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {moleculeExamples.slice(0, 4).map((example) => (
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
              <CardTitle className="text-xs">Endpoint portfolio</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[10px] text-muted-foreground">
              {admet?.spec.endpoints.map((endpoint) => (
                <div
                  key={endpoint.key}
                  className="flex items-center justify-between gap-2 rounded-md border border-border/40 px-2.5 py-1.5"
                >
                  <span className="truncate text-foreground">{endpoint.name}</span>
                  <Badge variant="outline" className="shrink-0 px-1.5 py-0 text-[8px]">
                    {endpoint.task === "classification" ? "class" : "reg"}
                  </Badge>
                </div>
              ))}
              {!admet && !admetError && (
                <div className="flex items-center gap-2 px-1 py-2">
                  <Loader2 className="size-3.5 animate-spin text-primary" />
                  Loading endpoint metadata…
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          {!result ? (
            <Card className="flex min-h-[560px] items-center justify-center border-dashed bg-card/30">
              <div className="max-w-sm px-6 text-center">
                <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
                  <Activity className="size-6" strokeWidth={1.5} />
                </div>
                <h3 className="mt-4 text-sm font-semibold">No ADMET profile yet</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Enter a SMILES string or choose an example. The engine returns
                  solubility, Caco-2, CYP3A4, hERG and Ames predictions with
                  applicability-domain flags.
                </p>
                <div className="mt-4 flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground/70">
                  <Droplets className="size-3" />
                  Absorption
                  <span className="text-border">·</span>
                  <Pill className="size-3" />
                  Metabolism
                  <span className="text-border">·</span>
                  <HeartPulse className="size-3" />
                  Toxicity
                </div>
              </div>
            </Card>
          ) : (
            <>
              <Card className="overflow-hidden bg-card/70">
                <CardHeader className="border-b border-border/60 pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-sm">Molecular input</CardTitle>
                      <CardDescription className="mt-1 font-mono text-[10px]">
                        {admet?.spec.endpoints.length ?? 0} endpoints · ONNX Runtime Web
                      </CardDescription>
                    </div>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {formatNumber(result.predictions.length)} predictions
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
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/qsar?smiles=${encodeURIComponent(result.canonicalSmiles)}`}>
                          <Target className="size-3.5" />
                          QSAR prediction
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/explorer?smiles=${encodeURIComponent(result.canonicalSmiles)}`}>
                          <FlaskConical className="size-3.5" />
                          Full profile
                        </Link>
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {groupedPredictions.map(([dimension, predictions]) => {
                const Icon = dimensionIcons[dimension] ?? Activity;
                return (
                  <Card key={dimension} className="bg-card/60">
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-2 text-sm">
                        <Icon className="size-4 text-primary" />
                        {dimension}
                      </CardTitle>
                      <CardDescription>
                        Endpoint-specific predictions with applicability domain.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-3 sm:grid-cols-2">
                      {predictions.map((prediction) => (
                        <EndpointCard key={prediction.endpoint.key} prediction={prediction} />
                      ))}
                    </CardContent>
                  </Card>
                );
              })}

              <Card className="border-amber-500/20 bg-amber-500/5">
                <CardContent className="flex flex-col gap-2 p-4 text-[11px] leading-relaxed text-muted-foreground sm:flex-row sm:items-start">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
                  <div>
                    <p className="font-medium text-amber-600 dark:text-amber-300">
                      ADMET predictions are not safety evidence
                    </p>
                    <p className="mt-1">
                      These models are trained on heterogeneous public datasets
                      and do not replace experimental ADME, toxicology or
                      regulatory evaluation. Use the applicability domain and the
                      per-endpoint test metrics.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function EndpointCard({ prediction }: { prediction: AdmetPrediction }) {
  const { endpoint, value, probability, positive, ad, interval, conformalStatus, error } =
    prediction;
  const isClassification = endpoint.task === "classification";

  if (error) {
    return (
      <div className="space-y-2 rounded-xl border border-rose-500/20 bg-rose-500/5 p-3">
        <p className="text-[11px] font-semibold text-foreground">{endpoint.name}</p>
        <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-rose-600 dark:text-rose-300">
          <AlertTriangle className="mt-0.5 size-3 shrink-0" />
          {error}
        </p>
      </div>
    );
  }
  const metrics = endpoint.metrics;
  const primaryMetric = isClassification
    ? `ROC-AUC ${metrics.roc_auc?.toFixed(3) ?? "—"}`
    : `R² ${metrics.r2?.toFixed(3) ?? "—"}`;

  return (
    <div className="space-y-2 rounded-xl border border-border/50 bg-background/30 p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold text-foreground">{endpoint.name}</p>
          <p className="mt-0.5 text-[9px] text-muted-foreground">
            {endpoint.training.n_test} test molecules · {primaryMetric}
          </p>
        </div>
        <Badge variant={adVariant(ad.status)} className="shrink-0 px-1.5 py-0 text-[8px]">
          {adLabel(ad.status)}
        </Badge>
      </div>

      {isClassification ? (
        <>
          <div className="flex items-end justify-between">
            <p className="font-mono text-xl font-semibold text-foreground">
              {probability !== null ? `${(probability * 100).toFixed(1)}%` : "—"}
            </p>
            <Badge
              variant={positive ? "danger" : "success"}
              className="mb-0.5 px-1.5 py-0 text-[8px]"
            >
              {admetClassificationLabel(endpoint, positive)}
            </Badge>
          </div>
          <Progress value={(probability ?? 0) * 100} className="h-1.5" />
          <div className="flex items-center justify-between text-[9px] text-muted-foreground">
            <span>Calibrated probability</span>
            <span className="font-mono">threshold {endpoint.decision_threshold?.toFixed(2) ?? "0.50"}</span>
          </div>
          <p className="text-[9px] text-muted-foreground">
            {admetConformalLabel(endpoint, conformalStatus)}
          </p>
        </>
      ) : (
        <>
          <p className="font-mono text-xl font-semibold text-foreground">
            {value !== null ? value.toFixed(2) : "—"}
            <span className="ml-1 text-[9px] font-normal text-muted-foreground">{endpoint.units}</span>
          </p>
          {interval && (
            <p className="text-[9px] text-muted-foreground">
              {(interval.coverage * 100).toFixed(0)}% interval{" "}
              <span className="font-mono text-foreground">
                {interval.low.toFixed(2)} – {interval.high.toFixed(2)}
              </span>
            </p>
          )}
          <div className="flex items-center justify-between text-[9px] text-muted-foreground">
            <span>Predicted value</span>
            <span className="font-mono">max Tanimoto {ad.maxSimilarity.toFixed(3)}</span>
          </div>
        </>
      )}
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

function adVariant(status: "in-domain" | "borderline" | "out-of-domain") {
  if (status === "in-domain") return "success" as const;
  if (status === "borderline") return "warning" as const;
  return "danger" as const;
}
