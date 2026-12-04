import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, CheckCircle2, Clock3, GitBranch, Layers, LockKeyhole } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export type PlaceholderFeature = {
  title: string;
  description: string;
  icon: LucideIcon;
};

export function ModulePlaceholder({
  eyebrow,
  title,
  description,
  icon: Icon,
  statusLabel,
  status = "progress",
  features,
  dependencies,
  note,
}: {
  eyebrow: string;
  title: string;
  description: string;
  icon: LucideIcon;
  statusLabel: string;
  status?: "progress" | "planned";
  features: PlaceholderFeature[];
  dependencies: string[];
  note?: string;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5 border-primary/20 bg-primary/5 text-primary">
              <Icon className="size-3" />
              {eyebrow}
            </Badge>
            <Badge variant={status === "progress" ? "warning" : "outline"} className="gap-1.5">
              {status === "progress" ? <Clock3 className="size-3" /> : <LockKeyhole className="size-3" />}
              {statusLabel}
            </Badge>
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/methodology">
            Validation protocol
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
        <Card className="bg-card/60">
          <CardHeader>
            <CardTitle className="text-sm">Planned capabilities</CardTitle>
            <CardDescription>
              Each capability is backed by a test and a benchmark gate. Nothing
              is exposed until it is validated.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {features.map((feature) => {
              const FeatureIcon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="rounded-xl border border-border/60 bg-background/30 p-4"
                >
                  <span className="grid size-9 place-items-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
                    <FeatureIcon className="size-4" strokeWidth={1.7} />
                  </span>
                  <p className="mt-3 text-xs font-semibold text-foreground">{feature.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="bg-card/60">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm">
                <GitBranch className="size-4 text-primary" />
                Dependency chain
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {dependencies.map((dependency, index) => (
                <div key={dependency} className="flex items-start gap-2">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-border/60 bg-background/50 font-mono text-[9px] text-muted-foreground">
                    {index + 1}
                  </span>
                  <span className="text-[11px] leading-relaxed text-muted-foreground">
                    {dependency}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-primary/20 bg-primary/5">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-xs">
                <CheckCircle2 className="size-4 text-primary" />
                Scientific contract
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[11px] leading-relaxed text-muted-foreground">
              <p>
                No metric is displayed before it is measured. No prediction is
                shown without its applicability domain and model version.
              </p>
              <Separator />
              <p className="text-[10px]">
                {note ??
                  "Research use only. Predictions are hypotheses, not experimental evidence."}
              </p>
            </CardContent>
          </Card>

          <Card className="border-dashed bg-card/30">
            <CardContent className="flex items-center gap-3 p-4">
              <span className="grid size-9 place-items-center rounded-lg border border-border/60 bg-background/40 text-muted-foreground">
                <Layers className="size-4" />
              </span>
              <div>
                <p className="text-[11px] font-medium text-foreground">Explore what is live</p>
                <Link href="/explorer" className="text-[10px] text-primary hover:underline">
                  Open Molecule Explorer →
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
