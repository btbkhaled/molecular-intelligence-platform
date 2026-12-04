import Link from "next/link";
import { ArrowRight, BookOpen, FlaskConical, Sparkles } from "lucide-react";

import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";

const links = [
  { href: "/explorer", label: "Platform" },
  { href: "/methodology", label: "Methodology" },
  { href: "/benchmarks", label: "Benchmarks" },
  { href: "/references", label: "References" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-[1400px] items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />
        <nav className="ml-6 hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
            <Link href="/methodology">
              <BookOpen className="size-3.5" />
              Methodology
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/explorer">
              <FlaskConical className="size-3.5" />
              Launch Explorer
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border/60 bg-card/30">
      <div className="mx-auto grid w-full max-w-[1400px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr_1fr] lg:px-8">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-xs leading-relaxed text-muted-foreground">
            An end-to-end computational drug discovery platform integrating
            cheminformatics, QSAR, ADMET prediction, molecular similarity and
            explainable artificial intelligence.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-[10px] text-amber-600 dark:text-amber-300">
            <Sparkles className="size-3" />
            Research use only — not for clinical decisions
          </div>
        </div>

        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
            Platform
          </p>
          <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
            <li><Link href="/explorer" className="hover:text-foreground">Molecule Explorer</Link></li>
            <li><Link href="/similarity" className="hover:text-foreground">Similarity Search</Link></li>
            <li><Link href="/qsar" className="hover:text-foreground">QSAR</Link></li>
            <li><Link href="/admet" className="hover:text-foreground">ADMET</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
            Science
          </p>
          <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
            <li><Link href="/methodology" className="hover:text-foreground">Methodology</Link></li>
            <li><Link href="/benchmarks" className="hover:text-foreground">Benchmarks</Link></li>
            <li><Link href="/references" className="hover:text-foreground">References</Link></li>
            <li><Link href="/reports" className="hover:text-foreground">Reports</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
            Data
          </p>
          <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
            <li>ChEMBL · CHEMBL203</li>
            <li>Therapeutics Data Commons</li>
            <li>MoleculeNet</li>
            <li>PubChem</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-border/50 px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-2 text-[10px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Molecular Intelligence Platform. Code MIT · data licenses documented separately.</p>
          <p className="font-mono">EGFR · CHEMBL203 · scaffold-validated · v0.1.0</p>
        </div>
      </div>
    </footer>
  );
}
