"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { useTheme } from "next-themes";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type ChemicalSpacePoint = {
  id: string;
  x: number;
  y: number;
  pIC50: number;
  activityBand: "active" | "inactive" | "intermediate";
};

type ChemicalSpaceData = {
  schema_version: number;
  source: string;
  method: string;
  params: Record<string, string | number>;
  count: number;
  points: ChemicalSpacePoint[];
};

let spacePromise: Promise<ChemicalSpaceData> | null = null;

function loadChemicalSpace(): Promise<ChemicalSpaceData> {
  if (!spacePromise) {
    spacePromise = fetch("/data/chemical_space.json")
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Failed to load chemical space (${response.status}).`);
        }
        return response.json() as Promise<ChemicalSpaceData>;
      })
      .catch((error) => {
        spacePromise = null;
        throw error;
      });
  }
  return spacePromise;
}

export function ChemicalSpacePlot({ className }: { className?: string }) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== "light";
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [data, setData] = React.useState<ChemicalSpaceData | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    loadChemicalSpace()
      .then((loaded) => {
        if (active) setData(loaded);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Unable to load chemical space.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data) return;

    const context = canvas.getContext("2d");
    if (!context) return;

    const width = 1000;
    const height = 460;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = "100%";
    canvas.style.height = "auto";
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);

    const padding = 34;
    const xs = data.points.map((point) => point.x);
    const ys = data.points.map((point) => point.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;

    const project = (point: ChemicalSpacePoint) => ({
      x: padding + ((point.x - minX) / spanX) * (width - padding * 2),
      y: height - padding - ((point.y - minY) / spanY) * (height - padding * 2),
    });

    const gridColor = isDark ? "rgba(148,163,184,0.12)" : "rgba(100,116,139,0.14)";
    context.strokeStyle = gridColor;
    context.lineWidth = 1;

    for (let step = 1; step < 4; step += 1) {
      const gx = padding + (step / 4) * (width - padding * 2);
      const gy = padding + (step / 4) * (height - padding * 2);
      context.beginPath();
      context.moveTo(gx, padding);
      context.lineTo(gx, height - padding);
      context.stroke();
      context.beginPath();
      context.moveTo(padding, gy);
      context.lineTo(width - padding, gy);
      context.stroke();
    }

    const colors = {
      active: isDark ? "#2dd4bf" : "#0f766e",
      inactive: isDark ? "#fb7185" : "#e11d48",
      intermediate: isDark ? "#fbbf24" : "#d97706",
    };
    const order: Array<ChemicalSpacePoint["activityBand"]> = ["inactive", "intermediate", "active"];

    for (const band of order) {
      context.fillStyle = colors[band];
      context.globalAlpha = band === "active" ? 0.72 : 0.6;
      for (const point of data.points) {
        if (point.activityBand !== band) continue;
        const position = project(point);
        context.beginPath();
        context.arc(position.x, position.y, 2.1, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.globalAlpha = 1;

    context.fillStyle = isDark ? "rgba(231,238,248,0.45)" : "rgba(15,23,42,0.45)";
    context.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
    context.fillText(`${data.method}-1`, width - padding - 46, height - 10);
    context.save();
    context.translate(12, padding + 46);
    context.rotate(-Math.PI / 2);
    context.fillText(`${data.method}-2`, 0, 0);
    context.restore();
  }, [data, isDark]);

  const counts = React.useMemo(() => {
    if (!data) return { active: 0, inactive: 0, intermediate: 0 };
    return data.points.reduce(
      (accumulator, point) => {
        accumulator[point.activityBand] += 1;
        return accumulator;
      },
      { active: 0, inactive: 0, intermediate: 0 },
    );
  }, [data]);

  return (
    <Card className={cn("bg-card/60", className)}>
      <CardHeader>
        <CardTitle className="text-sm">Chemical space</CardTitle>
        <CardDescription>
          {data
            ? `${data.method} projection of Morgan 2048 fingerprints · ${data.count.toLocaleString()} EGFR molecules · color = known pIC50 band.`
            : "Loading the precomputed projection…"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && (
          <p className="text-[11px] text-rose-600 dark:text-rose-300">{error}</p>
        )}
        {!data && !error && (
          <div className="flex h-[260px] items-center justify-center rounded-lg border border-border/50 bg-background/30">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        )}
        <div className={cn("relative overflow-hidden rounded-lg border border-border/50 bg-background/30", !data && "hidden")}>
          <canvas ref={canvasRef} className="block w-full" aria-label="Chemical space projection" />
        </div>
        {data && (
          <div className="flex flex-wrap items-center gap-4 text-[10px] text-muted-foreground">
            <Legend color="bg-teal-500" label={`Active (${counts.active.toLocaleString()})`} />
            <Legend color="bg-amber-500" label={`Intermediate (${counts.intermediate.toLocaleString()})`} />
            <Legend color="bg-rose-500" label={`Inactive (${counts.inactive.toLocaleString()})`} />
            <span className="ml-auto text-[9px] text-muted-foreground/70">
              Static projection · not a predictive map
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("size-2 rounded-full", color)} />
      {label}
    </span>
  );
}
