"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  GitCompareArrows,
  Loader2,
  Search,
  Sparkles,
  Target,
} from "lucide-react";

import { useTheme } from "next-themes";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { demoLibrary } from "@/lib/chem/demo-library";
import { moleculeExamples } from "@/lib/chem/examples";
import { tanimotoSimilarity } from "@/lib/chem/fingerprints";
import { recolorMoleculeSvg } from "@/lib/chem/svg";
import { useRDKit } from "@/lib/chem/use-rdkit";
import { cn } from "@/lib/utils";

type SimilarityHit = {
  name: string;
  note: string;
  category: string;
  smiles: string;
  similarity: number;
  svg: string;
};

type QueryResult = {
  canonicalSmiles: string;
  svg: string;
  fingerprintBits: number;
};

export function SimilarityExplorer({ initialSmiles }: { initialSmiles?: string }) {
  const { status, rdkit, error: rdkitError } = useRDKit();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== "light";
  const [input, setInput] = React.useState(initialSmiles ?? moleculeExamples[0].smiles);
  const [query, setQuery] = React.useState<QueryResult | null>(null);
  const [hits, setHits] = React.useState<SimilarityHit[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [isComputing, setIsComputing] = React.useState(false);
  const didAutoRun = React.useRef(false);

  const compute = React.useCallback(
    async (value: string) => {
      if (!rdkit) return;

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

        const queryFingerprint = queryMol.get_morgan_fp_as_uint8array() as Uint8Array;
        const queryResult: QueryResult = {
          canonicalSmiles: queryMol.get_smiles(),
          svg: queryMol.get_svg(520, 340),
          fingerprintBits: queryFingerprint.length * 8,
        };

        const nextHits: SimilarityHit[] = [];

        for (const entry of demoLibrary) {
          const mol = rdkit.get_mol(entry.smiles);
          if (!mol || !mol.is_valid()) {
            mol?.delete();
            continue;
          }

          try {
            const fingerprint = mol.get_morgan_fp_as_uint8array() as Uint8Array;
            nextHits.push({
              name: entry.name,
              note: entry.note,
              category: entry.category,
              smiles: mol.get_smiles(),
              similarity: tanimotoSimilarity(queryFingerprint, fingerprint),
              svg: mol.get_svg(220, 160),
            });
          } finally {
            mol.delete();
          }
        }

        nextHits.sort((a, b) => b.similarity - a.similarity);
        setQuery(queryResult);
        setHits(nextHits.slice(0, 8));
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
    [rdkit],
  );

  React.useEffect(() => {
    if (status !== "ready" || !initialSmiles || didAutoRun.current) return;
    didAutoRun.current = true;
    setInput(initialSmiles);
    void compute(initialSmiles);
  }, [status, initialSmiles, compute]);

  function handleExample(smiles: string) {
    setInput(smiles);
    void compute(smiles);
  }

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
              Morgan 2048 · Tanimoto
            </Badge>
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            Similarity Search
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Find the closest structural neighbours in a curated demo library.
            Similarity is a hypothesis generator, not an activity prediction.
          </p>
        </div>
        <Badge variant={status === "ready" ? "success" : status === "error" ? "danger" : "warning"}>
          {status === "ready" ? "RDKit ready" : status === "error" ? "RDKit error" : "Loading RDKit"}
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
              Query a molecule against {demoLibrary.length} known compounds.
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
              disabled={status !== "ready" || isComputing}
            >
              {isComputing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <GitCompareArrows className="size-4" />
              )}
              {isComputing ? "Computing neighbours…" : "Find similar compounds"}
            </Button>

            {rdkitError && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-600 dark:text-rose-300">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                <span>{rdkitError.message}</span>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-600 dark:text-rose-300">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                <span>{error}</span>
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
                    onClick={() => handleExample(example.smiles)}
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
                  Analyze a SMILES string to rank the demo library by Morgan
                  fingerprint similarity.
                </p>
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
                        {query.fingerprintBits}-bit Morgan · Tanimoto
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
                          <Sparkles className="size-3.5" />
                          Full analysis
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="ghost">
                        <Link href="/qsar">
                          <Target className="size-3.5" />
                          QSAR engine
                        </Link>
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {hits.map((hit) => (
                  <Card key={hit.name} className="card-hover overflow-hidden bg-card/60">
                    <div
                      className="flex h-[150px] items-center justify-center border-b border-border/50 bg-[radial-gradient(ellipse_at_center,rgba(45,212,191,0.06),transparent_70%)] p-2 [&_svg]:h-auto [&_svg]:max-h-[130px] [&_svg]:w-full"
                      dangerouslySetInnerHTML={{ __html: recolorMoleculeSvg(hit.svg, isDark) }}
                    />
                    <CardContent className="space-y-2 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-foreground">
                            {hit.name}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-[9px] leading-relaxed text-muted-foreground">
                            {hit.note}
                          </p>
                        </div>
                        <Badge
                          variant={hit.category === "EGFR" ? "success" : "outline"}
                          className="shrink-0 px-1.5 py-0 text-[8px]"
                        >
                          {hit.category}
                        </Badge>
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-[9px]">
                          <span className="text-muted-foreground">Tanimoto</span>
                          <span className={cn(
                            "font-mono font-semibold",
                            hit.similarity >= 0.7
                              ? "text-emerald-500 dark:text-emerald-300"
                              : hit.similarity >= 0.4
                                ? "text-amber-500 dark:text-amber-300"
                                : "text-muted-foreground",
                          )}>
                            {hit.similarity.toFixed(3)}
                          </span>
                        </div>
                        <Progress value={hit.similarity * 100} className="mt-1 h-1" />
                      </div>
                      <Link
                        href={`/explorer?smiles=${encodeURIComponent(hit.smiles)}`}
                        className="inline-flex items-center gap-1 text-[9px] text-primary hover:underline"
                      >
                        Inspect
                        <ArrowUpRight className="size-2.5" />
                      </Link>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
