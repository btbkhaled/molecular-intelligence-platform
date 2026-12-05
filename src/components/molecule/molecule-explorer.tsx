"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock3,
  Copy,
  Download,
  Fingerprint,
  FlaskConical,
  GitCompareArrows,
  Info,
  Layers,
  Loader2,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  descriptor,
  lipinskiVeberChecks,
  parseDescriptors,
  type RDKitDescriptors,
} from "@/lib/chem/descriptors";
import { moleculeExamples } from "@/lib/chem/examples";
import { recolorMoleculeSvg } from "@/lib/chem/svg";
import { useRDKit } from "@/lib/chem/use-rdkit";
import { cn } from "@/lib/utils";

type Analysis = {
  input: string;
  canonicalSmiles: string;
  inchi: string;
  inchikey: string;
  svg: string;
  descriptors: RDKitDescriptors;
  fingerprintBits: number;
};

const propertyItems = [
  { label: "Molecular weight", key: "amw", unit: "Da", digits: 1 },
  { label: "cLogP", key: "CrippenClogP", unit: "", digits: 2 },
  { label: "TPSA", key: "tpsa", unit: "Å²", digits: 1 },
  { label: "H-bond donors", key: "NumHBD", unit: "", digits: 0 },
  { label: "H-bond acceptors", key: "NumHBA", unit: "", digits: 0 },
  { label: "Rotatable bonds", key: "NumRotatableBonds", unit: "", digits: 0 },
  { label: "Rings", key: "NumRings", unit: "", digits: 0 },
  { label: "Aromatic rings", key: "NumAromaticRings", unit: "", digits: 0 },
  { label: "Heavy atoms", key: "NumHeavyAtoms", unit: "", digits: 0 },
  { label: "Fraction Csp3", key: "FractionCSP3", unit: "", digits: 2 },
  { label: "Heteroatoms", key: "NumHeteroatoms", unit: "", digits: 0 },
  { label: "Labute ASA", key: "labuteASA", unit: "Å²", digits: 1 },
] as const;

export function MoleculeExplorer({ initialSmiles }: { initialSmiles?: string }) {
  const { status, rdkit, error: rdkitError } = useRDKit();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== "light";
  const [input, setInput] = React.useState(initialSmiles ?? "");
  const [analysis, setAnalysis] = React.useState<Analysis | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const didAutoRun = React.useRef(false);

  const analyze = React.useCallback(
    async (value: string) => {
      if (!rdkit) return;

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
          throw new Error("RDKit could not parse this structure. Check the SMILES syntax.");
        }

        if (!mol.is_valid()) {
          throw new Error("The structure is chemically invalid according to RDKit.");
        }

        const descriptors = parseDescriptors(mol.get_descriptors());
        const canonicalSmiles = mol.get_smiles();
        const inchi = mol.get_inchi();
        const inchikey = inchi ? rdkit.get_inchikey_for_inchi(inchi) : "";
        const svg = mol.get_svg(560, 380);
        const fingerprint = mol.get_morgan_fp_as_uint8array() as Uint8Array;

        setAnalysis({
          input: trimmed,
          canonicalSmiles,
          inchi,
          inchikey,
          svg,
          descriptors,
          fingerprintBits: fingerprint.length * 8,
        });
      } catch (cause) {
        const message =
          cause instanceof Error ? cause.message : "Unable to analyze this structure.";
        setError(message);
        setAnalysis(null);
      } finally {
        mol?.delete();
        setIsAnalyzing(false);
      }
    },
    [rdkit],
  );

  React.useEffect(() => {
    if (status !== "ready" || !initialSmiles || didAutoRun.current) return;
    didAutoRun.current = true;
    setInput(initialSmiles);
    void analyze(initialSmiles);
  }, [status, initialSmiles, analyze]);

  async function copyValue(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Clipboard access is not available in this browser.");
    }
  }

  function handleExample(smiles: string) {
    setInput(smiles);
    void analyze(smiles);
  }

  function downloadAnalysis() {
    if (!analysis) return;
    const payload = {
      generatedAt: new Date().toISOString(),
      engine: "RDKit.js",
      target: "EGFR · CHEMBL203",
      ...analysis,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "molecule-analysis.json";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Analysis exported as JSON");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5 border-primary/20 bg-primary/5 text-primary">
              <FlaskConical className="size-3" />
              Molecular input
            </Badge>
            <Badge variant="secondary" className="font-mono text-[10px]">
              RDKit.js · browser-local
            </Badge>
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            Molecule Explorer
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Validate a structure, inspect its 2D depiction and compute
            physicochemical descriptors. Everything runs in your browser; the
            structure is not uploaded.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/library">
              <Layers className="size-3.5" />
              Library import
            </Link>
          </Button>
          <Badge variant={status === "ready" ? "success" : status === "error" ? "danger" : "warning"}>
            {status === "ready" ? "RDKit ready" : status === "error" ? "RDKit error" : "Loading RDKit"}
          </Badge>
          <Badge variant="outline" className="font-mono text-[10px]">
            Morgan 2048
          </Badge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[420px_1fr] lg:items-start">
        {/* Input column */}
        <div className="space-y-4 lg:sticky lg:top-24">
          <Card className="bg-card/70">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Sparkles className="size-4 text-primary" />
                Enter a molecule
              </CardTitle>
              <CardDescription>
                SMILES is supported today. InChI and SDF import are on the S2
                ingestion roadmap.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <label htmlFor="smiles" className="text-[11px] font-medium text-foreground">
                SMILES string
              </label>
              <Textarea
                id="smiles"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="e.g. COc1cc2ncnc(Nc3ccc(F)c(Cl)c3)c2cc1OCCCN1CCOCC1"
                className="min-h-[132px] resize-y font-mono text-xs leading-relaxed"
                spellCheck={false}
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  className="flex-1"
                  onClick={() => void analyze(input)}
                  disabled={status !== "ready" || isAnalyzing}
                >
                  {isAnalyzing ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <FlaskConical className="size-4" />
                  )}
                  {isAnalyzing ? "Analyzing…" : "Analyze molecule"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setInput("");
                    setAnalysis(null);
                    setError(null);
                  }}
                >
                  Clear
                </Button>
              </div>

              {status === "loading" && (
                <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin text-primary" />
                  Loading RDKit WebAssembly (7.1 MB, cached after first load)…
                </div>
              )}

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
                  {moleculeExamples.map((example) => (
                    <button
                      key={example.name}
                      type="button"
                      onClick={() => handleExample(example.smiles)}
                      className="rounded-full border border-border/70 bg-background/40 px-2.5 py-1 text-[10px] text-muted-foreground transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-primary"
                      title={example.note}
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
                What this step does
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[11px] leading-relaxed text-muted-foreground">
              <p>
                <span className="text-foreground">Canonicalization</span> —
                RDKit parses the graph and returns a canonical SMILES.
              </p>
              <p>
                <span className="text-foreground">Descriptors</span> — molecular
                weight, Crippen logP, TPSA, HBD/HBA, rings and more.
              </p>
              <p>
                <span className="text-foreground">Fingerprint</span> — Morgan
                radius 2, 2048 bits, ready for Tanimoto and QSAR.
              </p>
              <p className="pt-1 text-[10px] text-muted-foreground/70">
                Full salt stripping, charge normalization and tautomer handling
                run in the research pipeline before model training.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Result column */}
        <div className="space-y-4">
          {!analysis ? (
            <Card className="flex min-h-[560px] items-center justify-center border-dashed bg-card/30">
              <div className="max-w-sm px-6 text-center">
                <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
                  <FlaskConical className="size-6" strokeWidth={1.5} />
                </div>
                <h3 className="mt-4 text-sm font-semibold">No structure analyzed yet</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Paste a SMILES string or choose an example. The explorer will
                  validate it, draw the 2D structure and compute descriptors.
                </p>
                <div className="mt-4 flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground/70">
                  <Fingerprint className="size-3" />
                  2048-bit Morgan fingerprint
                  <span className="text-border">·</span>
                  <Target className="size-3" />
                  EGFR-ready
                </div>
              </div>
            </Card>
          ) : (
            <>
              <Card className="overflow-hidden bg-card/70">
                <CardHeader className="border-b border-border/60 pb-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="text-sm">Structure</CardTitle>
                      <CardDescription className="mt-1 font-mono text-[10px]">
                        {analysis.fingerprintBits}-bit Morgan · RDKit.js
                      </CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={downloadAnalysis}>
                        <Download className="size-3.5" />
                        Export JSON
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div
                    className="flex min-h-[300px] items-center justify-center bg-[radial-gradient(ellipse_at_center,rgba(45,212,191,0.08),transparent_65%)] p-4 [&_svg]:h-auto [&_svg]:max-h-[380px] [&_svg]:w-full"
                    dangerouslySetInnerHTML={{
                      __html: recolorMoleculeSvg(analysis.svg, isDark),
                    }}
                  />
                  <div className="border-t border-border/60 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
                        Canonical SMILES
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-[10px]"
                        onClick={() => copyValue(analysis.canonicalSmiles, "SMILES")}
                      >
                        <Copy className="size-3" />
                        Copy
                      </Button>
                    </div>
                    <p className="mt-1 break-all font-mono text-[11px] leading-relaxed text-foreground">
                      {analysis.canonicalSmiles}
                    </p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-center">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
                          InChIKey
                        </p>
                        <p className="mt-1 break-all font-mono text-[10px] text-muted-foreground">
                          {analysis.inchikey || "Not available"}
                        </p>
                      </div>
                      <Badge variant="success" className="w-fit">
                        <Check className="size-3" />
                        Valid structure
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
                <Card className="bg-card/70">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">Physicochemical profile</CardTitle>
                    <CardDescription>
                      Computed locally with RDKit.js. Values are descriptive, not
                      experimental measurements.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                      {propertyItems.map((item) => {
                        const raw = descriptor(analysis.descriptors, item.key);
                        const value = item.key === "FractionCSP3" ? raw * 100 : raw;
                        return (
                          <div key={item.label} className="rounded-lg border border-border/50 bg-background/30 px-3 py-2">
                            <p className="text-[9px] uppercase tracking-[0.12em] text-muted-foreground/70">
                              {item.label}
                            </p>
                            <p className="mt-1 font-mono text-sm text-foreground">
                              {value.toFixed(item.digits)}
                              {item.unit && (
                                <span className="ml-1 text-[9px] text-muted-foreground">{item.unit}</span>
                              )}
                              {item.key === "FractionCSP3" && (
                                <span className="ml-1 text-[9px] text-muted-foreground">%</span>
                              )}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-card/70">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">Drug-likeness checks</CardTitle>
                    <CardDescription>
                      Lipinski and Veber heuristics. Passing does not imply
                      developability.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {lipinskiVeberChecks(analysis.descriptors).map((check) => (
                      <div
                        key={check.label}
                        className="flex items-center justify-between gap-2 rounded-md border border-border/40 px-2.5 py-1.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[10px] text-foreground">{check.label}</p>
                          <p className="font-mono text-[9px] text-muted-foreground">
                            {check.value} · limit {check.limit}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "grid size-5 shrink-0 place-items-center rounded-full",
                            check.passes
                              ? "bg-emerald-500/15 text-emerald-500 dark:text-emerald-300"
                              : "bg-rose-500/15 text-rose-500 dark:text-rose-300",
                          )}
                        >
                          {check.passes ? <Check className="size-3" /> : <X className="size-3" />}
                        </span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>

              <Card className="bg-card/70">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Prediction readiness</CardTitle>
                  <CardDescription>
                    The explorer prepares the inputs used by the QSAR and ADMET
                    engines. Model inference is enabled when each gate is passed.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <ReadinessRow label="Structure validated" done />
                    <ReadinessRow label={`Morgan fingerprint · ${analysis.fingerprintBits} bits`} done />
                    <ReadinessRow label="QSAR model · EGFR pIC50" done={false} note="S5" />
                    <ReadinessRow label="ADMET endpoints" done={false} note="S7" />
                  </div>
                  <Separator className="my-4" />
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/similarity?smiles=${encodeURIComponent(analysis.canonicalSmiles)}`}>
                        <GitCompareArrows className="size-3.5" />
                        Find similar compounds
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link href="/qsar">
                        <Target className="size-3.5" />
                        QSAR engine
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="ghost">
                      <Link href="/methodology">
                        Methodology
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </Button>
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

function ReadinessRow({ label, done, note }: { label: string; done: boolean; note?: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border/50 bg-background/30 px-3 py-2">
      <span
        className={cn(
          "grid size-5 place-items-center rounded-full",
          done ? "bg-emerald-500/15 text-emerald-500 dark:text-emerald-300" : "bg-amber-500/15 text-amber-500 dark:text-amber-300",
        )}
      >
        {done ? <Check className="size-3" /> : <Clock3 className="size-3" />}
      </span>
      <span className="min-w-0 flex-1 truncate text-[11px] text-foreground">{label}</span>
      {note ? (
        <Badge variant={done ? "success" : "warning"} className="px-1.5 py-0 text-[9px]">
          {note}
        </Badge>
      ) : (
        <Badge variant="success" className="px-1.5 py-0 text-[9px]">
          Ready
        </Badge>
      )}
    </div>
  );
}
