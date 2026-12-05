"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Database,
  FlaskConical,
  GitCompareArrows,
  Loader2,
  Search,
  Sparkles,
  Target,
} from "lucide-react";
import { useTheme } from "next-themes";

import { ChemicalSpacePlot } from "@/components/similarity/chemical-space-plot";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { moleculeExamples } from "@/lib/chem/examples";
import {
  findNearestNeighbours,
  loadSimilarityIndex,
  type SimilarityHit,
  type SimilarityIndex,
} from "@/lib/chem/similarity-index";
import { recolorMoleculeSvg } from "@/lib/chem/svg";
import { useRDKit } from "@/lib/chem/use-rdkit";
import { cn } from "@/lib/utils";

type QueryResult = {
  canonicalSmiles: string;
  svg: string;
  fingerprintBits: number;
};

type DisplayHit = SimilarityHit & { svg: string };

export function SimilarityExplorer({ initialSmiles }: { initialSmiles?: string }) {
  const { status, rdkit, error: rdkitError } = useRDKit();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== "light";

  const [input, setInput] = React.useState(initialSmiles ?? moleculeExamples[0].smiles);
  const [index, setIndex] = React.useState<SimilarityIndex | null>(null);
  const [indexFingerprints, setIndexFingerprints] = React.useState<Uint8Array | null>(null);
  const [indexError, setIndexError] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState<QueryResult | null>(null);
  const [hits, setHits] = React.useState<DisplayHit[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [isComputing, setIsComputing] = React.useState(false);
  const didAutoRun = React.useRef(false);

  React.useEffect(() => {
    let active = true;

    loadSimilarityIndex()
      .then(({ index: loadedIndex, fingerprints }) => {
        if (active) {
          setIndex(loadedIndex);
          setIndexFingerprints(fingerprints);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setIndexError(
            cause instanceof Error ? cause.message : "Unable to load the similarity index.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const activityCounts = React.useMemo(() => {
    if (!index) return { active: 0, inactive: 0, intermediate: 0 };
    return index.molecules.reduce(
      (counts, molecule) => {
        counts[molecule.activityBand] += 1;
        return counts;
      },
      { active: 0, inactive: 0, intermediate: 0 },
    );
  }, [index]);

  const compute = React.useCallback(
    async (value: string) => {
      if (!rdkit || !index || !indexFingerprints) return;

      const trimmed = value.trim();
      if (!trimmed) {
        setError("Enter a SMILES string first.");
        return;
      }

      setIsComputing(true);
      setError(null);
      await new Promise((resolve) => setTimeout(resolve, 0));

      let queryMol: ReturnType<typeof rdkit.get_mol> = null;

      try {
        queryMol = rdkit.get_mol(trimmed);
        if (!queryMol) {
          throw new Error("RDKit could not parse this structure.");
        }
        if (!queryMol.is_valid()) {
          throw new Error("The structure is chemically invalid according to RDKit.");
        }

        const queryFingerprint = queryMol.get_morgan_fp_as_uint8array(
          JSON.stringify({
            radius: index.radius,
            nBits: index.nBits,
          }),
        ) as Uint8Array;

        const nearest = findNearestNeighbours(queryFingerprint, indexFingerprints, index, 12);
        const displayHits: DisplayHit[] = [];

        for (const hit of nearest) {
          const mol = rdkit.get_mol(hit.molecule.smiles);
          if (!mol || !mol.is_valid()) {
            mol?.delete();
            continue;
          }
          try {
            displayHits.push({
              ...hit,
              svg: mol.get_svg(220, 160),
            });
          } finally {
            mol.delete();
          }
        }

        setQuery({
          canonicalSmiles: queryMol.get_smiles(),
          svg: queryMol.get_svg(520, 340),
          fingerprintBits: queryFingerprint.length * 8,
        });
        setHits(displayHits);
      } catch (cause) {
        const message =
          cause instanceof Error ? cause.message : "Unable to compute similarity.";
        setError(message);
        setQuery(null);
        setHits([]);
      } finally {
        queryMol?.delete();
        setIsComputing(false);
      }
    },
    [rdkit, index, indexFingerprints],
  );

  React.useEffect(() => {
    if (
      status !== "ready" ||
      !rdkit ||
      !index ||
      !indexFingerprints ||
      !initialSmiles ||
      didAutoRun.current
    ) {
      return;
    }
    didAutoRun.current = true;
    setInput(initialSmiles);
    void compute(initialSmiles);
  }, [status, rdkit, index, indexFingerprints, initialSmiles, compute]);

  const isReady = status === "ready" && Boolean(index) && Boolean(indexFingerprints);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5 border-primary/20 bg-primary/5 text-primary">
              <GitCompareArrows className="size-3" />
              Chemical space
            </Badge>
            <Badge variant="secondary" className="font-mono text-[10px]">
              Morgan {index?.nBits ?? 2048} · Tanimoto
            </Badge>
            <Badge variant="outline" className="font-mono text-[10px]">
              ChEMBL_37 · {index ? index.count.toLocaleString() : "loading"} molecules
            </Badge>
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            Similarity Search
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Search the full EGFR audit library by Morgan fingerprint similarity.
            Known pIC50 values are experimental ChEMBL medians, not model
            predictions.
          </p>
        </div>
        <Badge variant={isReady ? "success" : indexError ? "danger" : "warning"}>
          {isReady ? "Library ready" : indexError ? "Library error" : "Loading library"}
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-[400px_1fr] lg:items-start">
        <Card className="bg-card/70 lg:sticky lg:top-24">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Search className="size-4 text-primary" />
              Reference compound
            </CardTitle>
            <CardDescription>
              Query the {index ? index.count.toLocaleString() : "6,557"} molecules
              from the S1 EGFR audit.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Paste a SMILES string…"
              className="min-h-[120px] resize-y font-mono text-xs leading-relaxed"
              spellCheck={false}
            />
            <Button
              type="button"
              className="w-full"
              onClick={() => void compute(input)}
              disabled={!isReady || isComputing}
            >
              {isComputing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <GitCompareArrows className="size-4" />
              )}
              {isComputing ? "Computing neighbours…" : "Find similar compounds"}
            </Button>

            {rdkitError && <InlineError message={rdkitError.message} />}
            {indexError && <InlineError message={indexError} />}
            {error && <InlineError message={error} />}

            {!index && !indexError && (
              <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin text-primary" />
                Loading 6,557 fingerprints…
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <IndexStat label="Molecules" value={index?.count ?? 0} />
              <IndexStat label="Active" value={activityCounts.active} />
              <IndexStat label="Inactive" value={activityCounts.inactive} />
            </div>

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
                      void compute(example.smiles);
                    }}
                    className="rounded-full border border-border/70 bg-background/40 px-2.5 py-1 text-[10px] text-muted-foreground transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-primary"
                  >
                    {example.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-[10px] leading-relaxed text-muted-foreground">
              <p className="font-medium text-amber-600 dark:text-amber-300">Interpretation</p>
              <p className="mt-1">
                Tanimoto &gt; 0.7 often indicates close structural analogues;
                0.4–0.7 is a broader chemical neighbourhood. A high score does
                not prove shared biological activity.
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          {!query ? (
            <Card className="flex min-h-[420px] items-center justify-center border-dashed bg-card/30">
              <div className="max-w-sm px-6 text-center">
                <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
                  <GitCompareArrows className="size-6" strokeWidth={1.5} />
                </div>
                <h3 className="mt-4 text-sm font-semibold">No reference compound yet</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Analyze a SMILES string to rank the full EGFR library by Morgan
                  fingerprint similarity.
                </p>
                <div className="mt-4 flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground/70">
                  <Database className="size-3" />
                  6,557 molecules
                  <span className="text-border">·</span>
                  <Sparkles className="size-3" />
                  2,432 scaffolds
                </div>
              </div>
            </Card>
          ) : (
            <>
              <Card className="overflow-hidden bg-card/70">
                <CardHeader className="border-b border-border/60 pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-sm">Reference structure</CardTitle>
                      <CardDescription className="mt-1 font-mono text-[10px]">
                        {query.fingerprintBits}-bit Morgan · Tanimoto · top 12
                      </CardDescription>
                    </div>
                    <Badge variant="success">
                      <Check className="size-3" />
                      Valid
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-4 p-4 sm:grid-cols-[240px_1fr] sm:items-center">
                  <div
                    className="flex min-h-[180px] items-center justify-center rounded-lg border border-border/50 bg-background/30 p-2 [&_svg]:h-auto [&_svg]:max-h-[200px] [&_svg]:w-full"
                    dangerouslySetInnerHTML={{ __html: recolorMoleculeSvg(query.svg, isDark) }}
                  />
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
                      Canonical SMILES
                    </p>
                    <p className="mt-1 break-all font-mono text-[11px] leading-relaxed">
                      {query.canonicalSmiles}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/explorer?smiles=${encodeURIComponent(query.canonicalSmiles)}`}>
                          <FlaskConical className="size-3.5" />
                          Full analysis
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/qsar?smiles=${encodeURIComponent(query.canonicalSmiles)}`}>
                          <Target className="size-3.5" />
                          QSAR prediction
                        </Link>
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {hits.map((hit) => (
                  <Card key={`${hit.molecule.id}-${hit.similarity}`} className="card-hover overflow-hidden bg-card/60">
                    <div
                      className="flex h-[150px] items-center justify-center border-b border-border/50 bg-[radial-gradient(ellipse_at_center,rgba(45,212,191,0.06),transparent_70%)] p-2 [&_svg]:h-auto [&_svg]:max-h-[130px] [&_svg]:w-full"
                      dangerouslySetInnerHTML={{ __html: recolorMoleculeSvg(hit.svg, isDark) }}
                    />
                    <CardContent className="space-y-2 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-mono text-[11px] font-semibold text-foreground">
                            {hit.molecule.id}
                          </p>
                          <p className="mt-0.5 text-[9px] text-muted-foreground">
                            Known pIC50{" "}
                            <span className="font-mono text-foreground">
                              {hit.molecule.pIC50.toFixed(2)}
                            </span>
                          </p>
                        </div>
                        <Badge
                          variant={activityVariant(hit.molecule.activityBand)}
                          className="shrink-0 px-1.5 py-0 text-[8px] capitalize"
                        >
                          {hit.molecule.activityBand}
                        </Badge>
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-[9px]">
                          <span className="text-muted-foreground">Tanimoto</span>
                          <span
                            className={cn(
                              "font-mono font-semibold",
                              hit.similarity >= 0.7
                                ? "text-emerald-500 dark:text-emerald-300"
                                : hit.similarity >= 0.4
                                  ? "text-amber-500 dark:text-amber-300"
                                  : "text-muted-foreground",
                            )}
                          >
                            {hit.similarity.toFixed(3)}
                          </span>
                        </div>
                        <Progress value={hit.similarity * 100} className="mt-1 h-1" />
                      </div>
                      <div className="grid grid-cols-3 gap-1 text-[8px] text-muted-foreground">
                        <span>MW {hit.molecule.mw.toFixed(0)}</span>
                        <span>cLogP {hit.molecule.clogp.toFixed(1)}</span>
                        <span>TPSA {hit.molecule.tpsa.toFixed(0)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <Link
                          href={`/explorer?smiles=${encodeURIComponent(hit.molecule.smiles)}`}
                          className="inline-flex items-center gap-1 text-[9px] text-primary hover:underline"
                        >
                          Inspect
                          <ArrowUpRight className="size-2.5" />
                        </Link>
                        <Link
                          href={`/qsar?smiles=${encodeURIComponent(hit.molecule.smiles)}`}
                          className="text-[9px] text-muted-foreground hover:text-foreground"
                        >
                          QSAR
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <p className="text-[10px] leading-relaxed text-muted-foreground/70">
                Known pIC50 values are ChEMBL experimental medians after the S1
                audit. Similarity is a structural heuristic, not an activity
                prediction. The query itself can appear in the library with a
                score of 1.000.
              </p>
            </>
          )}
        </div>
      </div>

      <ChemicalSpacePlot />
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

function IndexStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border/50 bg-background/30 px-2 py-1.5 text-center">
      <p className="font-mono text-xs text-foreground">{value.toLocaleString()}</p>
      <p className="text-[8px] uppercase tracking-[0.1em] text-muted-foreground/70">{label}</p>
    </div>
  );
}

function activityVariant(activity: "active" | "inactive" | "intermediate") {
  if (activity === "active") return "success" as const;
  if (activity === "inactive") return "outline" as const;
  return "warning" as const;
}
