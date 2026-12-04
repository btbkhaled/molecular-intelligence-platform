import Link from "next/link";
import { Hexagon } from "lucide-react";

import { cn } from "@/lib/utils";

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("group flex items-center gap-3", className)}>
      <span className="relative grid size-9 place-items-center rounded-xl border border-primary/25 bg-primary/10 text-primary shadow-[0_0_24px_-8px_var(--primary)]">
        <Hexagon className="size-5" strokeWidth={1.6} />
        <span className="absolute size-1.5 rounded-full bg-primary shadow-[0_0_10px_2px_var(--primary)]" />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-sm font-semibold tracking-tight text-foreground">
            Molecular Intelligence
          </span>
          <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
            Platform
          </span>
        </span>
      )}
    </Link>
  );
}
