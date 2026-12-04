"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="grid min-h-screen place-items-center bg-background px-6">
      <div className="max-w-lg text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-rose-500/20 bg-rose-500/10 text-rose-500">
          <AlertTriangle className="size-6" strokeWidth={1.5} />
        </div>
        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          Unexpected error
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          The scientific engine hit an unexpected state.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {error.message || "An unknown error occurred while rendering this page."}
        </p>
        <Button className="mt-6" onClick={reset}>
          <RefreshCw className="size-4" />
          Try again
        </Button>
      </div>
    </main>
  );
}
