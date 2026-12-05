"use client";

import * as React from "react";
import type { Mol } from "@rdkit/rdkit";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Download,
  Filter,
  FlaskConical,
  Loader2,
  SlidersHorizontal,
  Trophy,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { moleculeExamples } from "@/lib/chem/examples";
import { lipinskiVeberChecks, parseDescriptors, type PropertyCheck } from "@/lib/chem/descriptors";
import { useRDKit } from "@/lib/chem/use-rdkit";
import { loadAdmet, predictAdmet, type AdmetModel, type AdmetPrediction } from "@/lib/ml/admet";
import { loadTreeQsar, predictTree, type TreeQsar } from "@/lib/ml/onnx-qsar";
import type { ApplicabilityDomain } from "@/lib/ml/qsar";
import { clamp, cn, formatNumber } from "@/lib/utils";

const MAX_MOLECULES = 20;

type Weights = {
  activity: number;
  admet: number;
  properties: number;
  confidence: number;
};

type Filters = {
  excludeOutOfDomain: boolean;
  excludeHighHerg: boolean;
  excludeAmes: boolean;
  excludePropertyFails: boolean;
};

type BaseMolecule = {
  index: number;
  canonicalSmiles: string;
  pIC50: number;
  probability: number;
  qsarAd: ApplicabilityDomain;
  conformalStatus: "confident-active" | "confident-inactive" | "uncertain" | "empty";
  admet: AdmetPrediction[];
  properties: PropertyCheck[];
};

type DimensionScores = {
  activity: number;
  admet: number;
  properties: number;
  confidence: number;
  composite: number;
};

type RankedMolecule = BaseMolecule & {
  scores: DimensionScores;
  flags: string[];
  excluded: boolean;
  stability: string;
};

const DEFAULT_WEIGHTS: Weights = {
  activity: 35,
  admet: 30,
  properties: 20,
  confidence: 15,
};

const DEFAULT_FILTERS: Filters = {
  excludeOutOfDomain: false,
  excludeHighHerg: false,
  excludeAmes: false,
  excludePropertyFails: false,
};

export function RankingExplorer() {
  const { status: rdkitStatus, rdkit, error: rdkitError } = useRDKit();
  const [tree, setTree] = React.useState<TreeQsar | null>(null);
  const [admet, setAdmet] = React.useState<AdmetModel | null>(null);
  const [modelError, setModelError] = React.useState<string | null>(null);
  const [modelsLoading, setModelsLoading] = React.useState(true);
  const [input, setInput] = React.useState(
    moleculeExamples.map((example) => example.smiles).join("\n"),
  );
  const [baseRows, setBaseRows] = React.useState<BaseMolecule[]>([]);
  const [weights, setWeights] = React.useState<Weights>(DEFAULT_WEIGHTS);
  const [filters, setFilters] = React.useState<Filters>(DEFAULT_FILTERS);
  const [error, setError] = React.useState<string | null>(null);
  const [isRanking, setIsRanking] = React.useState(false);
  const didAutoRun = React.useRef(false);

  React.useEffect(() => {
    let active = true;
    Promise.all([loadTreeQsar(), loadAdmet()])
      .then(([loadedTree, loadedAdmet]) => {
        if (active) {
          setTree(loadedTree);
          setAdmet(loadedAdmet);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setModelError(
            cause instanceof Error ? cause.message : "Unable to load the ranking models.",
          );
        }
      })
      .finally(() => {
        if (active) setModelsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const rankLibrary = React.useCallback(
    async (value: string) => {
      if (!rdkit || !tree || !admet) return;

      const smilesList = value
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      if (smilesList.length === 0) {
        setError("Paste at least one SMILES string.");
        return;
      }

      setIsRanking(true);
      setError(null);
      const rows: BaseMolecule[] = [];

      try {
        for (let index = 0; index < smilesList.length && index < MAX_MOLECULES; index += 1) {
          const smiles = smilesList[index];
          let mol: Mol | null = null;

          try {
            mol = rdkit.get_mol(smiles);
            if (!mol || !mol.is_valid()) {
              continue;
            }

            const rawDescriptors = JSON.parse(mol.get_descriptors()) as Record<string, number>;
            const descriptorValues = tree.spec.features.descriptors.map((spec) =>
              Number(rawDescriptors[spec.key] ?? 0),
            );
            const morganBytes = mol.get_morgan_fp_as_uint8array(
              JSON.stringify({
                radius: tree.spec.features.morgan.radius,
                nBits: tree.spec.features.morgan.nBits,
              }),
            ) as Uint8Array;

            const [treePrediction, admetPredictions] = await Promise.all([
              predictTree(tree, morganBytes, descriptorValues),
              predictAdmet(admet, morganBytes, descriptorValues),
            ]);

            rows.push({
              index,
              canonicalSmiles: mol.get_smiles(),
              pIC50: treePrediction.pIC50,
              probability: treePrediction.probability,
              qsarAd: treePrediction.ad,
              conformalStatus: treePrediction.conformalStatus,
              admet: admetPredictions,
              properties: lipinskiVeberChecks(parseDescriptors(mol.get_descriptors())),
            });
          } finally {
            mol?.delete();
          }

          if (index % 5 === 0) {
            await new Promise((resolve) => setTimeout(resolve, 0));
          }
        }

        if (rows.length === 0) {
          throw new Error("No valid molecules could be parsed.");
        }

        setBaseRows(rows);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Unable to rank the library.");
      } finally {
        setIsRanking(false);
      }
    },
    [rdkit, tree, admet],
  );

  React.useEffect(() => {
    if (
      rdkitStatus !== "ready" ||
      !rdkit ||
      !tree ||
      !admet ||
      modelsLoading ||
      didAutoRun.current
    ) {
      return;
    }
    didAutoRun.current = true;
    void rankLibrary(input);
  }, [rdkitStatus, rdkit, tree, admet, modelsLoading, input, rankLibrary]);

  const rankedRows = React.useMemo(
    () => scoreAndRank(baseRows, weights, filters),
    [baseRows, weights, filters],
  );

  const summary = React.useMemo(() => {
    const excluded = rankedRows.filter((row) => row.excluded).length;
    const inDomain = rankedRows.filter(
      (row) => !row.excluded && row.qsarAd.status === "in-domain",
    ).length;
    return { total: rankedRows.length, excluded, inDomain };
  }, [rankedRows]);

  const isReady = rdkitStatus === "ready" && Boolean(rdkit) && Boolean(tree) && Boolean(admet);

  function exportCsv() {
    if (rankedRows.length === 0) return;
    const header = [
      "rank",
      "smiles",
      "pIC50",
      "active_probability",
      "qsar_ad",
      "conformal",
      "activity_score",
      "admet_score",
      "property_score",
      "confidence_score",
      "composite",
      "stability",
      "excluded",
      "flags",
    ];
    const lines = rankedRows.map((row, index) =>
      [
        index + 1,
        row.canonicalSmiles,
        row.pIC50.toFixed(3),
        row.probability.toFixed(4),
        row.qsarAd.status,
        row.conformalStatus,
        row.scores.activity.toFixed(3),
        row.scores.admet.toFixed(3),
        row.scores.properties.toFixed(3),
        row.scores.confidence.toFixed(3),
        row.scores.composite.toFixed(3),
        row.stability,
        row.excluded,
        row.flags.join("; "),
      ]
        .map(csvEscape)
        .join(","),
    );
    downloadBlob(
      new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv" }),
      "molecular-ranking.csv",
    );
  }

  function exportHtmlReport() {
    if (rankedRows.length === 0) return;
    const rows = rankedRows
      .map(
        (row, index) => `
          <tr class="${row.excluded ? "excluded" : ""}">
            <td>${index + 1}</td>
            <td class="mono">${escapeHtml(row.canonicalSmiles)}</td>
            <td>${row.pIC50.toFixed(2)}</td>
            <td>${(row.probability * 100).toFixed(1)}%</td>
            <td>${row.qsarAd.status}</td>
            <td>${row.scores.activity.toFixed(2)}</td>
            <td>${row.scores.admet.toFixed(2)}</td>
            <td>${row.scores.properties.toFixed(2)}</td>
            <td>${row.scores.confidence.toFixed(2)}</td>
            <td><strong>${row.scores.composite.toFixed(3)}</strong></td>
            <td>${row.stability}</td>
            <td>${escapeHtml(row.flags.join("; ") || "—")}</td>
          </tr>`,
      )
      .join("");

    const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Molecular ranking report</title>
<style>
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;margin:32px;color:#0f172a}
h1{margin-bottom:4px} .muted{color:#64748b;font-size:13px}
table{border-collapse:collapse;width:100%;margin-top:20px;font-size:12px}
th,td{border:1px solid #e2e8f0;padding:6px 8px;text-align:left}
th{background:#f8fafc} .mono{font-family:ui-monospace,Menlo,monospace;font-size:10px;max-width:340px;word-break:break-all}
.excluded{opacity:.5} .note{margin-top:20px;padding:12px;background:#fffbeb;border:1px solid #fde68a;font-size:12px}
</style></head><body>
<h1>Molecular Intelligence Platform — candidate ranking</h1>
<p class="muted">Generated ${new Date().toISOString()} · Research use only · not a clinical or regulatory decision.</p>
<p class="muted">Weights: activity ${weights.activity}, ADMET ${weights.admet}, properties ${weights.properties}, confidence ${weights.confidence}. Scores are normalized and shown per dimension.</p>
<table><thead><tr><th>#</th><th>SMILES</th><th>pIC50</th><th>Active prob.</th><th>AD</th><th>Activity</th><th>ADMET</th><th>Properties</th><th>Confidence</th><th>Composite</th><th>Stability</th><th>Flags</th></tr></thead>
<tbody>${rows}</tbody></table>
<p class="note">A composite score is a prioritization aid, not a decision. Inspect the per-dimension scores, applicability domain and uncertainty before any experimental follow-up.</p>
</body></html>`;

    downloadBlob(new Blob([html], { type: "text/html" }), "molecular-ranking-report.html");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5 border-primary/20 bg-primary/5 text-primary">
              <Trophy className="size-3" />
              Candidate ranking
            </Badge>
            <Badge variant="success" className="gap-1.5">
              <Check className="size-3" />
              QSAR + ADMET
            </Badge>
            <Badge variant="secondary" className="font-mono text-[10px]">
              configurable weights
            </Badge>
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            Prioritize a library
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Rank molecules across predicted activity, ADMET profile, drug-like
            properties and confidence. Every dimension stays visible; no single
            score is a decision.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={exportCsv} disabled={rankedRows.length === 0}>
            <Download className="size-3.5" />
            CSV
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={exportHtmlReport} disabled={rankedRows.length === 0}>
            <Download className="size-3.5" />
            HTML report
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr] lg:items-start">
        <div className="space-y-4 lg:sticky lg:top-24">
          <Card className="bg-card/70">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <FlaskConical className="size-4 text-primary" />
                Molecular library
              </CardTitle>
              <CardDescription>
                One SMILES per line, up to {MAX_MOLECULES} molecules. Models run
                locally in your browser.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                className="min-h-[160px] resize-y font-mono text-xs leading-relaxed"
                spellCheck={false}
              />
              <Button
                type="button"
                className="w-full"
                onClick={() => void rankLibrary(input)}
                disabled={!isReady || isRanking}
              >
                {isRanking ? <Loader2 className="size-4 animate-spin" /> : <Trophy className="size-4" />}
                {isRanking ? "Ranking library…" : "Rank library"}
              </Button>

              {rdkitError && <InlineError message={rdkitError.message} />}
              {modelError && <InlineError message={modelError} />}
              {error && <InlineError message={error} />}
              {modelsLoading && (
                <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin text-primary" />
                  Loading QSAR + ADMET ONNX models…
                </div>
              )}

              <Separator />

              <div>
                <p className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
                  <SlidersHorizontal className="size-3" />
                  Weights
                </p>
                <div className="space-y-2">
                  {(
                    [
                      ["activity", "Activity"],
                      ["admet", "ADMET"],
                      ["properties", "Properties"],
                      ["confidence", "Confidence"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="block">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-foreground">{label}</span>
                        <span className="font-mono text-muted-foreground">{weights[key]}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={weights[key]}
                        onChange={(event) =>
                          setWeights((current) => ({
                            ...current,
                            [key]: Number(event.target.value),
                          }))
                        }
                        className="mt-1 w-full accent-teal-500"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <Separator />

              <div>
                <p className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
                  <Filter className="size-3" />
                  Hard filters
                </p>
                <div className="space-y-1.5 text-[10px] text-muted-foreground">
                  {(
                    [
                      ["excludeOutOfDomain", "Exclude QSAR out-of-domain"],
                      ["excludeHighHerg", "Exclude high hERG risk"],
                      ["excludeAmes", "Exclude Ames positive"],
                      ["excludePropertyFails", "Exclude >2 property failures"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={filters[key]}
                        onChange={(event) =>
                          setFilters((current) => ({ ...current, [key]: event.target.checked }))
                        }
                        className="size-3 accent-teal-500"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/40">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs">How the score works</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[10px] leading-relaxed text-muted-foreground">
              <p>
                <span className="text-foreground">Activity</span> — normalized
                QSAR pIC50.
              </p>
              <p>
                <span className="text-foreground">ADMET</span> — desirability of
                solubility, Caco-2, CYP3A4, hERG and Ames predictions.
              </p>
              <p>
                <span className="text-foreground">Properties</span> — fraction of
                Lipinski/Veber checks passing.
              </p>
              <p>
                <span className="text-foreground">Confidence</span> — QSAR/ADMET
                applicability domain and conformal uncertainty.
              </p>
              <p className="pt-1 text-[9px] text-muted-foreground/70">
                Stability column = rank range under ±20% activity-weight
                perturbation.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Summary label="Molecules" value={summary.total} />
            <Summary label="In QSAR domain" value={summary.inDomain} />
            <Summary label="Excluded" value={summary.excluded} />
            <Summary
              label="Top score"
              value={rankedRows[0]?.scores.composite ?? 0}
              digits={3}
            />
          </div>

          {rankedRows.length === 0 ? (
            <Card className="flex min-h-[420px] items-center justify-center border-dashed bg-card/30">
              <div className="max-w-sm px-6 text-center">
                <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
                  <Trophy className="size-6" strokeWidth={1.5} />
                </div>
                <h3 className="mt-4 text-sm font-semibold">No ranking yet</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Paste a SMILES library or use the examples. The engine combines
                  QSAR, ADMET, properties and confidence into a transparent
                  multi-criteria ranking.
                </p>
              </div>
            </Card>
          ) : (
            <Card className="overflow-hidden bg-card/60">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Ranked candidates</CardTitle>
                <CardDescription>
                  Composite scores are normalized; per-dimension scores remain
                  visible. Excluded rows stay in the table with their reasons.
                </CardDescription>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full min-w-[980px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-border/60 text-[10px] uppercase tracking-[0.12em] text-muted-foreground/70">
                      <th className="pb-2 pr-3 font-medium">#</th>
                      <th className="pb-2 pr-3 font-medium">Molecule</th>
                      <th className="pb-2 pr-3 font-medium">Activity</th>
                      <th className="pb-2 pr-3 font-medium">ADMET</th>
                      <th className="pb-2 pr-3 font-medium">Properties</th>
                      <th className="pb-2 pr-3 font-medium">Confidence</th>
                      <th className="pb-2 pr-3 font-medium">Composite</th>
                      <th className="pb-2 pr-3 font-medium">Stability</th>
                      <th className="pb-2 font-medium">Flags</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankedRows.map((row, index) => (
                      <tr
                        key={row.index}
                        className={cn(
                          "border-b border-border/40 last:border-b-0",
                          row.excluded && "opacity-50",
                        )}
                      >
                        <td className="py-2.5 pr-3 font-mono text-[10px] text-muted-foreground">
                          {index + 1}
                        </td>
                        <td className="max-w-[300px] py-2.5 pr-3">
                          <Link
                            href={`/qsar?smiles=${encodeURIComponent(row.canonicalSmiles)}`}
                            className="block truncate font-mono text-[10px] text-foreground hover:text-primary"
                            title={row.canonicalSmiles}
                          >
                            {row.canonicalSmiles}
                          </Link>
                          <p className="mt-0.5 text-[9px] text-muted-foreground">
                            pIC50 {row.pIC50.toFixed(2)} · active {(row.probability * 100).toFixed(0)}%
                          </p>
                        </td>
                        <ScoreCell value={row.scores.activity} />
                        <ScoreCell value={row.scores.admet} />
                        <td className="py-2.5 pr-3">
                          <p className="font-mono text-[10px] text-foreground">
                            {row.properties.filter((check) => check.passes).length}/{row.properties.length}
                          </p>
                          <Progress value={row.scores.properties * 100} className="mt-1 h-1" />
                        </td>
                        <ScoreCell value={row.scores.confidence} />
                        <td className="py-2.5 pr-3">
                          <p className="font-mono text-sm font-semibold text-foreground">
                            {row.scores.composite.toFixed(3)}
                          </p>
                          <Progress value={row.scores.composite * 100} className="mt-1 h-1" />
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[10px] text-muted-foreground">
                          {row.stability}
                        </td>
                        <td className="py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {row.excluded && <Badge variant="danger" className="px-1.5 py-0 text-[8px]">Excluded</Badge>}
                            {row.flags.slice(0, 3).map((flag) => (
                              <Badge key={flag} variant={flagVariant(flag)} className="px-1.5 py-0 text-[8px]">
                                {flag}
                              </Badge>
                            ))}
                            {row.flags.length > 3 && (
                              <span className="text-[9px] text-muted-foreground">+{row.flags.length - 3}</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}

          <Card className="border-amber-500/20 bg-amber-500/5">
            <CardContent className="flex flex-col gap-2 p-4 text-[11px] leading-relaxed text-muted-foreground sm:flex-row sm:items-start">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
              <div>
                <p className="font-medium text-amber-600 dark:text-amber-300">
                  A ranking is not a decision
                </p>
                <p className="mt-1">
                  No single score should hide the underlying dimensions. Inspect
                  the per-dimension scores, applicability domain, uncertainty and
                  model cards before ordering experiments.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function scoreAndRank(
  rows: BaseMolecule[],
  weights: Weights,
  filters: Filters,
): RankedMolecule[] {
  const scored = rows.map((row) => scoreRow(row, weights, filters));
  scored.sort((a, b) => {
    if (a.excluded !== b.excluded) return a.excluded ? 1 : -1;
    return b.scores.composite - a.scores.composite;
  });

  const variants: Weights[] = [
    weights,
    { ...weights, activity: weights.activity * 0.8 },
    { ...weights, activity: weights.activity * 1.2 },
  ];

  return scored.map((row) => {
    const ranks = variants.map((variantWeights) => {
      const order = [...scored]
        .filter((candidate) => !candidate.excluded)
        .sort(
          (a, b) =>
            compositeWithWeights(b, variantWeights) - compositeWithWeights(a, variantWeights),
        );
      const position = order.findIndex((candidate) => candidate.index === row.index);
      return position >= 0 ? position + 1 : order.length + 1;
    });
    return {
      ...row,
      stability: row.excluded ? "—" : `${Math.min(...ranks)}–${Math.max(...ranks)}`,
    };
  });
}

function scoreRow(row: BaseMolecule, weights: Weights, filters: Filters): RankedMolecule {
  const activityScore = clamp((row.pIC50 - 4) / 6, 0, 1);
  const admetScores = row.admet
    .filter((prediction) => !prediction.error)
    .map((prediction) => {
      if (prediction.endpoint.key === "solubility" && prediction.value !== null) {
        return clamp((prediction.value + 8) / 8, 0, 1);
      }
      if (prediction.endpoint.key === "caco2" && prediction.value !== null) {
        return clamp((prediction.value + 6) / 2, 0, 1);
      }
      if (prediction.probability !== null) {
        return clamp(1 - prediction.probability, 0, 1);
      }
      return 0.5;
    });
  const admetScore = admetScores.length
    ? admetScores.reduce((total, value) => total + value, 0) / admetScores.length
    : 0.5;
  const propertyScore =
    row.properties.length > 0
      ? row.properties.filter((check) => check.passes).length / row.properties.length
      : 0;
  const confidenceScore = averageConfidence(row);
  const scores: DimensionScores = {
    activity: activityScore,
    admet: admetScore,
    properties: propertyScore,
    confidence: confidenceScore,
    composite: normalizedComposite(
      { activity: activityScore, admet: admetScore, properties: propertyScore, confidence: confidenceScore },
      weights,
    ),
  };

  const herg = row.admet.find((prediction) => prediction.endpoint.key === "herg");
  const ames = row.admet.find((prediction) => prediction.endpoint.key === "ames");
  const flags: string[] = [];

  if (row.qsarAd.status === "out-of-domain") flags.push("QSAR out-of-domain");
  if (row.qsarAd.status === "borderline") flags.push("QSAR borderline");
  if (row.conformalStatus === "uncertain") flags.push("QSAR uncertain");
  if (herg?.positive) flags.push("hERG risk");
  if (ames?.positive) flags.push("Ames positive");
  if (row.properties.filter((check) => !check.passes).length > 2) flags.push(">2 property fails");

  const excluded =
    (filters.excludeOutOfDomain && row.qsarAd.status === "out-of-domain") ||
    (filters.excludeHighHerg && Boolean(herg?.positive)) ||
    (filters.excludeAmes && Boolean(ames?.positive)) ||
    (filters.excludePropertyFails &&
      row.properties.filter((check) => !check.passes).length > 2);

  return { ...row, scores, flags, excluded, stability: "—" };
}

function normalizedComposite(
  dimensions: Omit<DimensionScores, "composite">,
  weights: Weights,
) {
  const total = weights.activity + weights.admet + weights.properties + weights.confidence;
  if (total <= 0) return 0;
  return (
    (weights.activity * dimensions.activity +
      weights.admet * dimensions.admet +
      weights.properties * dimensions.properties +
      weights.confidence * dimensions.confidence) /
    total
  );
}

function compositeWithWeights(row: RankedMolecule, weights: Weights) {
  return normalizedComposite(
    {
      activity: row.scores.activity,
      admet: row.scores.admet,
      properties: row.scores.properties,
      confidence: row.scores.confidence,
    },
    weights,
  );
}

function averageConfidence(row: BaseMolecule) {
  const adScore = (status: ApplicabilityDomain["status"]) =>
    status === "in-domain" ? 1 : status === "borderline" ? 0.5 : 0;
  const conformalScore =
    row.conformalStatus === "confident-active" || row.conformalStatus === "confident-inactive"
      ? 1
      : row.conformalStatus === "uncertain"
        ? 0.5
        : 0.25;
  const admetScores = row.admet.map((prediction) => adScore(prediction.ad.status));
  const all = [adScore(row.qsarAd.status), conformalScore, ...admetScores];
  return all.reduce((total, value) => total + value, 0) / all.length;
}

function Summary({
  label,
  value,
  digits = 0,
}: {
  label: string;
  value: number;
  digits?: number;
}) {
  return (
    <Card className="bg-card/60">
      <CardContent className="p-3">
        <p className="text-[9px] uppercase tracking-[0.1em] text-muted-foreground/70">{label}</p>
        <p className="mt-0.5 font-mono text-lg font-semibold text-foreground">
          {digits ? value.toFixed(digits) : formatNumber(value)}
        </p>
      </CardContent>
    </Card>
  );
}

function ScoreCell({ value }: { value: number }) {
  return (
    <td className="py-2.5 pr-3">
      <p className="font-mono text-[10px] text-foreground">{value.toFixed(2)}</p>
      <Progress value={value * 100} className="mt-1 h-1" />
    </td>
  );
}

function flagVariant(flag: string) {
  if (flag.includes("out-of-domain") || flag === "Ames positive" || flag === "hERG risk") {
    return "danger" as const;
  }
  if (flag.includes("uncertain") || flag.includes("borderline") || flag.includes("property")) {
    return "warning" as const;
  }
  return "outline" as const;
}

function InlineError({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-600 dark:text-rose-300">
      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function csvEscape(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
