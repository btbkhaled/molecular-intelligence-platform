import type { Metadata } from "next";
import { ArrowUpRight, BookOpen, ExternalLink } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "References",
  description:
    "Scientific references for cheminformatics, QSAR validation, ADMET benchmarks and explainable AI.",
};

const groups = [
  {
    title: "Molecular data and benchmarks",
    description: "Primary databases and benchmark ecosystems used by the platform.",
    items: [
      {
        name: "ChEMBL",
        detail: "Bioactivity database maintained by EMBL-EBI.",
        href: "https://www.ebi.ac.uk/chembl/",
      },
      {
        name: "Therapeutics Data Commons",
        detail: "Benchmarks and datasets for therapeutics and ADMET tasks.",
        href: "https://tdcommons.ai/",
      },
      {
        name: "MoleculeNet",
        detail: "Benchmark collection for molecular machine learning.",
        href: "https://moleculenet.org/",
      },
      {
        name: "PubChem",
        detail: "Chemical structures, properties and bioassays.",
        href: "https://pubchem.ncbi.nlm.nih.gov/",
      },
    ],
  },
  {
    title: "Cheminformatics and modeling",
    description: "Core tooling and methodological references.",
    items: [
      {
        name: "RDKit",
        detail: "Open-source cheminformatics toolkit used for descriptors, fingerprints and standardization.",
        href: "https://www.rdkit.org/docs/",
      },
      {
        name: "RDKit.js",
        detail: "WebAssembly build of RDKit used for browser-local molecular analysis.",
        href: "https://github.com/rdkit/rdkit/tree/master/Code/MinimalLib",
      },
      {
        name: "MoleculeNet paper",
        detail: "Wu et al., Chemical Science, 2018 — benchmark datasets and evaluation practices.",
        href: "https://pubs.rsc.org/en/content/articlelanding/2018/sc/c7sc02664a",
      },
      {
        name: "ChEMBL paper",
        detail: "Zdrazil et al., Nucleic Acids Research, 2024 — ChEMBL database update.",
        href: "https://academic.oup.com/nar/article/52/D1/D1180/7332319",
      },
    ],
  },
  {
    title: "Validation and explainability",
    description: "The principles that constrain how predictions are presented.",
    items: [
      {
        name: "OECD QSAR principles",
        detail: "Validation principles for regulatory use of QSAR models.",
        href: "https://www.oecd.org/chemicalsafety/risk-assessment/validationofqsarmodels.htm",
      },
      {
        name: "SHAP",
        detail: "Lundberg and Lee — a unified approach to interpreting model predictions.",
        href: "https://shap.readthedocs.io/",
      },
      {
        name: "Scaffold splitting",
        detail: "Murcko scaffolds and generalization to new chemical series.",
        href: "https://pubs.acs.org/doi/10.1021/acs.jcim.9b00376",
      },
      {
        name: "Conformal prediction",
        detail: "Distribution-free uncertainty quantification for molecular property prediction.",
        href: "https://arxiv.org/abs/2107.00335",
      },
    ],
  },
];

export default function ReferencesPage() {
  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-3xl">
        <Badge variant="outline" className="gap-1.5 border-primary/20 bg-primary/5 text-primary">
          <BookOpen className="size-3" />
          Scientific references
        </Badge>
        <h1 className="mt-4 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
          Standing on documented methods.
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
          The platform is built on public data and open-source scientific
          software. References are kept here so that every modeling choice can
          be traced back to a method, a dataset or a validation principle.
        </p>
      </div>

      <div className="mt-10 space-y-8">
        {groups.map((group) => (
          <section key={group.title}>
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">{group.title}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{group.description}</p>
              </div>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {group.items.map((item) => (
                <a
                  key={item.name}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  className="group"
                >
                  <Card className="card-hover h-full bg-card/60">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-3">
                        <CardTitle className="text-sm group-hover:text-primary">
                          {item.name}
                        </CardTitle>
                        <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                      </div>
                      <CardDescription className="text-[11px] leading-relaxed">
                        {item.detail}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <span className="inline-flex items-center gap-1 text-[10px] text-primary/80">
                        <ExternalLink className="size-3" />
                        Open reference
                      </span>
                    </CardContent>
                  </Card>
                </a>
              ))}
            </div>
          </section>
        ))}
      </div>

      <Card className="mt-10 border-border/60 bg-card/40">
        <CardContent className="p-5 text-[11px] leading-relaxed text-muted-foreground">
          <p className="font-medium text-foreground">Citation and attribution</p>
          <p className="mt-1">
            ChEMBL data is distributed under CC BY-SA 4.0. TDC datasets carry
            endpoint-specific licenses; these will be documented in the data
            cards before any model is trained. Code is released under the
            repository license. This platform is not affiliated with ChEMBL,
            EMBL-EBI, Harvard University or the OECD.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
