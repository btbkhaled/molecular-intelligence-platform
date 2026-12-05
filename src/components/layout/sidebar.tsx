"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, CircleDot, Database, X } from "lucide-react";

import { Logo } from "@/components/layout/logo";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { navSections } from "@/lib/config/nav";
import { cn } from "@/lib/utils";

const statusColor: Record<string, string> = {
  ready: "bg-emerald-400",
  progress: "bg-amber-400",
  planned: "bg-slate-500",
};

export function Sidebar({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-50 flex w-[268px] flex-col border-r border-border/70 bg-card/80 backdrop-blur-xl transition-transform duration-300 lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full",
      )}
    >
      <div className="flex h-16 items-center justify-between border-b border-border/60 px-5">
        <Logo />
        <button
          type="button"
          onClick={onClose}
          className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground lg:hidden"
          aria-label="Close navigation"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="scrollbar-thin flex-1 overflow-y-auto px-3 py-5">
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-border/60 bg-background/40 px-3 py-2">
          <Database className="size-3.5 text-primary" />
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-foreground">EGFR · CHEMBL203</p>
            <p className="truncate text-[10px] text-muted-foreground">IC50 → pIC50 · scaffold split</p>
          </div>
          <Badge variant="success" className="ml-auto px-1.5 py-0 text-[9px]">
            GO
          </Badge>
        </div>

        <nav className="space-y-6">
          {navSections.map((section) => (
            <div key={section.label}>
              <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                {section.label}
              </p>
              <ul className="space-y-1">
                {section.items.map((item) => {
                  const active =
                    pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const Icon = item.icon;

                  return (
                    <li key={item.href}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Link
                            href={item.href}
                            onClick={onClose}
                            className={cn(
                              "group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors",
                              active
                                ? "border border-primary/20 bg-primary/10 text-primary"
                                : "border border-transparent text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                            )}
                          >
                            <Icon className="size-4 shrink-0" strokeWidth={1.7} />
                            <span className="truncate">{item.label}</span>
                            <span
                              className={cn(
                                "ml-auto size-1.5 rounded-full",
                                statusColor[item.status ?? "planned"],
                                active && "shadow-[0_0_8px_1px_currentColor]",
                              )}
                            />
                          </Link>
                        </TooltipTrigger>
                        <TooltipContent side="right" className="max-w-[220px]">
                          <p className="font-medium">{item.label}</p>
                          <p className="mt-0.5 text-muted-foreground">{item.description}</p>
                        </TooltipContent>
                      </Tooltip>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-border/60 p-4">
        <div className="rounded-xl border border-border/70 bg-background/40 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-foreground">Scientific build</span>
            <span className="font-mono text-[10px] text-muted-foreground">v1.0.0</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-[10px] text-muted-foreground">
            <span>V1 · complete · 13/13</span>
            <span>QSAR + ADMET</span>
          </div>
          <Progress value={100} className="mt-2 h-1" />
          <div className="mt-3 flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <CircleDot className="size-3 text-emerald-400" />
            <span>Local-first · Docker · CI</span>
          </div>
        </div>
        <Link
          href="/methodology"
          className="mt-3 flex items-center justify-between px-1 text-[10px] text-muted-foreground transition-colors hover:text-foreground"
        >
          <span>Methodology & limitations</span>
          <ChevronRight className="size-3" />
        </Link>
      </div>
    </aside>
  );
}
