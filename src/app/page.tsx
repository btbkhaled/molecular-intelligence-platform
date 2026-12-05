import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BrainCircuit,
  Check,
  Database,
  Dna,
  FlaskConical,
  GitCompareArrows,
  Layers,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Waves,
} from "lucide-react";

import { HeroSmilesInput } from "@/components/marketing/hero-smiles-input";
import { MoleculeVisual } from "@/components/marketing/molecule-visual";
import { SiteFooter, SiteHeader } from "@/components/marketing/site-chrome";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { platformStats, siteConfig } from "@/lib/config/site";

const pipeline = [
  {
    step: "01",
    title: "Ingest",
    icon: Database,
    description:
      "ChEMBL, TDC, PubChem, CSV and SDF are normalized into a single molecular schema with provenance.",
  },
  {
    step: "02",
    title: "Standardize",
    icon: Layers,
    description:
      "Validation, salt handling, charge normalization, stereochemistry preservation and duplicate detection.",
  },
  {
    step: "03",
    title: "Featurize",
    icon: Dna,
    description:
      "Physicochemical descriptors, Morgan fingerprints, MACCS keys and Tanimoto similarity.",
  },
  {
    step: "04",
    title: "Predict",
    icon: Target,
    description:
      "QSAR activity models and endpoint-specific ADMET models with scaffold-aware validation.",
  },
  {
    step: "05",
    title: "Explain",
    icon: BrainCircuit,
    description:
      "SHAP attribution, fingerprint-to-substructure mapping, applicability domain and uncertainty.",
  },
  {
    step: "06",
    title: "Prioritize",
    icon: Trophy,
    description:
      "Configurable multi-criteria ranking that keeps every dimension visible and auditable.",
  },
];

const rigor = [
  {
    title: "Scaffold-first validation",
    icon: GitCompareArrows,
    description:
      "Random splits overstate generalization. The primary estimate uses Murcko scaffold groups, with random and external tests reported separately.",
  },
  {
    title: "Applicability domain",
    icon: ShieldCheck,
    description:
      "Every prediction is flagged in-domain, borderline or out-of-domain using training-set similarity and descriptor distance.",
  },
  {
    title: "Calibrated uncertainty",
    icon: BarChart3,
    description:
      "Classification probabilities are calibrated; regression models report prediction intervals. No model probability is presented as clinical probability.",
  },
  {
    title: "Traceable processing",
    icon: Waves,
    description:
      "Raw structure, standardized structure, transformations and rejection reasons are logged. No chemical structure is changed silently.",
  },
];

const statusRows = [
  {
    module: "Molecule Explorer",
    status: "Live",
    variant: "success" as const,
    evidence: "RDKit.js validation · descriptors · 2D depiction",
  },
  {
    module: "Similarity Search",
    status: "Live",
    variant: "success" as const,
    evidence: "Morgan fingerprints · Tanimoto · 6,557 molecules",
  },
  {
    module: "Library Import",
    status: "Live",
    variant: "success" as const,
    evidence: "CSV/SDF · largest-fragment log · CSV export",
  },
  {
    module: "QSAR Engine",
    status: "Live tree model",
    variant: "success" as const,
    evidence: "XGBoost + LightGBM ONNX · scaffold test · linear fallback",
  },
  {
    module: "ADMET Engine",
    status: "Live",
    variant: "success" as const,
    evidence: "5 endpoints · ONNX · calibration · applicability domain",
  },
  {
    module: "Explainability",
    status: "Live global",
    variant: "success" as const,
    evidence: "TreeSHAP · base value · descriptor/bit importance · local surrogate",
  },
  {
    module: "Candidate Ranking",
    status: "Live",
    variant: "success" as const,
    evidence: "QSAR + ADMET · weights · stability · HTML/CSV",
  },
  {
    module: "Research Reports",
    status: "Live exports",
    variant: "success" as const,
    evidence: "Ranking HTML/CSV · molecule JSON · benchmark evidence",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-border/60">
          <div className="absolute inset-0 bg-grid mask-fade-bottom opacity-40" />
          <div className="absolute inset-0 bg-radial-teal" />
          <div className="relative mx-auto grid w-full max-w-[1400px] gap-10 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:px-8 lg:pb-24 lg:pt-20">
            <div className="max-w-3xl">
              <Badge variant="outline" className="mb-5 gap-2 border-primary/20 bg-primary/5 px-3 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                <Sparkles className="size-3" />
                Signature Project 01 · Pharmaceutical AI Engineering
              </Badge>

              <h1 className="text-balance text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
                Molecular intelligence,
                <span className="block text-gradient">from structure to decision.</span>
              </h1>

              <p className="mt-5 max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
                An end-to-end platform for molecular analysis, QSAR, ADMET
                prediction, similarity search and explainable candidate
                prioritization — built around one target, one endpoint and a
                validation protocol designed to survive review.
              </p>

              <div className="mt-7">
                <HeroSmilesInput />
              </div>

              <p className="mt-3 text-center text-[10px] text-muted-foreground/70 sm:text-left">
                Try gefitinib, erlotinib or osimertinib. The explorer validates
                the structure locally with RDKit.js.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Button asChild size="lg">
                  <Link href="/explorer">
                    <FlaskConical className="size-4" />
                    Open Molecule Explorer
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/methodology">
                    Read the methodology
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="size-3 text-emerald-400" />
                  EGFR · {siteConfig.target.chemblId}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="size-3 text-emerald-400" />
                  Scaffold split primary
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="size-3 text-emerald-400" />
                  Research use only
                </span>
              </div>
            </div>

            <MoleculeVisual className="lg:translate-x-4" />
          </div>
        </section>

        {/* Stats */}
        <section className="border-b border-border/60 bg-card/20">
          <div className="mx-auto grid w-full max-w-[1400px] grid-cols-2 divide-x divide-border/50 px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
            {platformStats.map((stat) => (
              <div key={stat.label} className="px-4 py-6 first:pl-0 last:pr-0 sm:px-6">
                <p className="font-mono text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                  {stat.value}
                </p>
                <p className="mt-1 text-[11px] font-medium text-foreground/80">{stat.label}</p>
                <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
                  {stat.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Pipeline */}
        <section id="platform" className="relative border-b border-border/60 py-16 sm:py-20">
          <div className="absolute inset-0 bg-grid-fine opacity-20" />
          <div className="relative mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
                  Platform architecture
                </p>
                <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
                  One molecule. Six scientific layers.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Each layer is a tested module, not a notebook. The dashboard
                  only exposes what the scientific engine can defend.
                </p>
              </div>
              <Badge variant="secondary" className="w-fit font-mono text-[10px]">
                SMILES → profile → ranked candidate
              </Badge>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {pipeline.map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.step} className="card-hover group bg-card/60">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <span className="grid size-10 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary transition-colors group-hover:bg-primary/15">
                          <Icon className="size-5" strokeWidth={1.6} />
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground/60">
                          {item.step}
                        </span>
                      </div>
                      <CardTitle className="mt-3">{item.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Rigor */}
        <section className="border-b border-border/60 py-16 sm:py-20">
          <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
              <div className="lg:sticky lg:top-24">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
                  Scientific rigor
                </p>
                <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
                  Built to survive review.
                </h2>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
                  The difference between a student project and a scientific
                  platform is not the model. It is the validation protocol,
                  the documentation of failure modes and the honesty of the
                  uncertainty.
                </p>
                <Button asChild variant="outline" className="mt-5">
                  <Link href="/methodology">
                    Read the protocol
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {rigor.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Card key={item.title} className="card-hover bg-card/60">
                      <CardHeader>
                        <span className="grid size-9 place-items-center rounded-lg border border-border/70 bg-background/50 text-primary">
                          <Icon className="size-4" strokeWidth={1.7} />
                        </span>
                        <CardTitle className="mt-2 text-sm">{item.title}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {item.description}
                        </p>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Status */}
        <section className="border-b border-border/60 bg-card/20 py-16 sm:py-20">
          <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
                  Build status
                </p>
                <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
                  What is live today.
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
                  No fabricated metrics. The platform is built in vertical
                  slices; each module moves from planned to live only after its
                  gate is passed.
                </p>
              </div>
              <Badge variant="success" className="w-fit gap-1.5">
                <Check className="size-3" />
                S1 complete · GO
              </Badge>
            </div>

            <div className="mt-8 overflow-hidden rounded-xl border border-border/70 bg-card/60">
              <div className="grid grid-cols-[1.3fr_0.7fr_2fr] gap-4 border-b border-border/60 px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70 sm:px-5">
                <span>Module</span>
                <span>Status</span>
                <span>Evidence</span>
              </div>
              {statusRows.map((row) => (
                <div
                  key={row.module}
                  className="grid grid-cols-[1.3fr_0.7fr_2fr] items-center gap-4 border-b border-border/40 px-4 py-3 text-xs last:border-b-0 sm:px-5"
                >
                  <span className="font-medium text-foreground">{row.module}</span>
                  <span>
                    <Badge variant={row.variant} className="whitespace-nowrap">
                      {row.status}
                    </Badge>
                  </span>
                  <span className="text-muted-foreground">{row.evidence}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="relative overflow-hidden py-16 sm:py-24">
          <div className="absolute inset-0 bg-radial-teal opacity-80" />
          <div className="absolute inset-0 bg-grid opacity-20" />
          <div className="relative mx-auto w-full max-w-[1000px] px-4 text-center sm:px-6 lg:px-8">
            <Badge variant="outline" className="mb-5 gap-2 border-primary/20 bg-primary/5 text-primary">
              <Activity className="size-3" />
              Start with a structure
            </Badge>
            <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
              From a SMILES to a defensible molecular profile.
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Explore physicochemical properties, find structural neighbours
              and prepare the molecule for QSAR, ADMET and explainability as
              the models come online.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg">
                <Link href="/explorer">
                  <FlaskConical className="size-4" />
                  Analyze a molecule
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/similarity">
                  <GitCompareArrows className="size-4" />
                  Find similar compounds
                </Link>
              </Button>
            </div>
            <p className="mt-5 text-[10px] text-muted-foreground/70">
              {siteConfig.researchUseOnly}
            </p>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
