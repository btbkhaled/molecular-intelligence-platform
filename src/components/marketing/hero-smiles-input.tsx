"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const DEFAULT_SMILES = "COc1cc2ncnc(Nc3ccc(F)c(Cl)c3)c2cc1OCCCN1CCOCC1";

export function HeroSmilesInput() {
  const router = useRouter();
  const [smiles, setSmiles] = React.useState(DEFAULT_SMILES);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = smiles.trim();
    if (!value) return;
    router.push(`/explorer?smiles=${encodeURIComponent(value)}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto flex w-full max-w-2xl flex-col gap-2 rounded-2xl border border-border/80 bg-card/70 p-2 shadow-[0_24px_80px_-40px_rgba(45,212,191,0.35)] backdrop-blur-xl sm:flex-row sm:items-center"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2 px-2">
        <Sparkles className="size-4 shrink-0 text-primary" />
        <Input
          value={smiles}
          onChange={(event) => setSmiles(event.target.value)}
          aria-label="SMILES string"
          placeholder="Paste a SMILES string…"
          className="h-11 border-0 bg-transparent px-0 font-mono text-xs shadow-none focus-visible:ring-0"
        />
      </div>
      <Button type="submit" size="lg" className="h-11 shrink-0">
        Analyze molecule
        <ArrowRight className="size-4" />
      </Button>
    </form>
  );
}
