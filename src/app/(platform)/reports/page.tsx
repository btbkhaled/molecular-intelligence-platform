import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Download,
  FileText,
  FlaskConical,
  ShieldCheck,
  Trophy,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export const metadata: Metadata = {
  title: "Research Reports",
  description:
    "Export molecular analyses, candidate rankings and benchmark evidence with model versions and limitations.",
};

const reports = [
  {
    title: "Candidate ranking report",
    description:
      "Rank a SMILES library across QSAR, ADMET, properties and confidence. Export a CSV or a self-contained HTML report with weights, per-dimension scores and flags.",
    href: "/ranking",
    action: "Open ranking",
    icon: Trophy,
    format: "HTML · CSV",
  },
  {
    title: "Molecule analysis",
    description:
      "Validate a structure, inspect its 2D depiction and export the RDKit descriptors, canonical SMILES and InChIKey as JSON.",
    href: "/explorer",
    action: "Open explorer",
    icon: FlaskConical,
    format: "JSON",
  },
  {
    title: "Benchmark evidence",
    description:
      "Review the measured QSAR and ADMET metrics, external drug holdout and small-data caveats. Model cards are linked from each benchmark section.",
    href: "/benchmarks",
    action: "Open benchmarks",
    icon: BarChart3,
    format: "Tables · model cards",
  },
];

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5 border-primary/20 bg-primary/5 text-primary">
              <FileText className="size-3" />
              Research reports
            </Badge>
            <Badge variant="success" className="gap-1.5">
              <Download className="size-3" />
              Exportable
            </Badge>
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            Report center
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Reports are generated locally from the same model artifacts and
            scores shown in the application. Each export carries model versions,
            weights and the research-use disclaimer.
          </p>
        </div>
        <Badge variant="warning" className="gap-1.5">
          <ShieldCheck className="size-3" />
          Research use only
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {reports.map((report) => {
          const Icon = report.icon;
          return (
            <Card key={report.title} className="card-hover bg-card/60">
              <CardHeader>
                <span className="grid size-10 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                  <Icon className="size-5" strokeWidth={1.6} />
                </span>
                <CardTitle className="mt-3 text-sm">{report.title}</CardTitle>
                <CardDescription>{report.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-between gap-3">
                <Badge variant="outline" className="font-mono text-[9px]">
                  {report.format}
                </Badge>
                <Button asChild size="sm" variant="outline">
                  <Link href={report.href}>
                    {report.action}
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="border-primary/20 bg-primary/5">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">What a report contains</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-[11px] leading-relaxed text-muted-foreground sm:grid-cols-3">
          <div className="rounded-lg border border-border/50 bg-background/30 p-3">
            <p className="font-medium text-foreground">Model provenance</p>
            <p className="mt-1">
              Endpoint names, ONNX model family, training/test sizes and the
              decision threshold or calibration used.
            </p>
          </div>
          <div className="rounded-lg border border-border/50 bg-background/30 p-3">
            <p className="font-medium text-foreground">Per-dimension scores</p>
            <p className="mt-1">
              Activity, ADMET, properties and confidence remain visible; no
              single composite score hides the underlying evidence.
            </p>
          </div>
          <div className="rounded-lg border border-border/50 bg-background/30 p-3">
            <p className="font-medium text-foreground">Limits and flags</p>
            <p className="mt-1">
              Applicability domain, conformal uncertainty, hERG/Ames flags and a
              research-use-only disclaimer.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card/60">
        <CardHeader>
          <CardTitle className="text-sm">Scientific report</CardTitle>
          <CardDescription>
            The full methodology, benchmark results, external holdout and
            limitations live in the repository documentation.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <Link href="/methodology">
              Methodology
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/benchmarks">
              Benchmark Center
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
          <Button asChild size="sm" variant="ghost">
            <Link href="/references">
              References
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      <Separator />
      <p className="text-[10px] leading-relaxed text-muted-foreground/70">
        Exported reports are research artifacts. They are not regulatory
        submissions, clinical decision documents or proof of experimental
        activity.
      </p>
    </div>
  );
}
