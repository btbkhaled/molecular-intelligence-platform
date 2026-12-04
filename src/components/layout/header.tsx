"use client";

import { usePathname } from "next/navigation";
import { Menu, Search, ShieldCheck } from "lucide-react";

import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { findNavItem } from "@/lib/config/nav";

export function Header({ onMenu }: { onMenu: () => void }) {
  const pathname = usePathname();
  const current = findNavItem(pathname);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/60 bg-background/80 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="lg:hidden"
        onClick={onMenu}
        aria-label="Open navigation"
      >
        <Menu className="size-4" />
      </Button>

      <div className="min-w-0">
        <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground/70">
          Platform
        </p>
        <h1 className="truncate text-sm font-semibold text-foreground">{current.label}</h1>
      </div>

      <div className="ml-auto hidden items-center gap-2 md:flex">
        <div className="flex h-9 w-[280px] items-center gap-2 rounded-lg border border-border/70 bg-card/60 px-3 text-xs text-muted-foreground/70">
          <Search className="size-3.5" />
          <span className="truncate">Search molecules, targets, models…</span>
          <kbd className="ml-auto rounded border border-border/70 bg-background/60 px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground">
            ⌘K
          </kbd>
        </div>
      </div>

      <Badge variant="warning" className="hidden gap-1.5 sm:inline-flex">
        <ShieldCheck className="size-3" />
        Research use only
      </Badge>

      <ThemeToggle />
    </header>
  );
}
