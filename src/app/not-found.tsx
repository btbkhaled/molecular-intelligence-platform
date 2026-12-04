import Link from "next/link";
import { ArrowLeft, FlaskConical } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-background px-6">
      <div className="max-w-md text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
          <FlaskConical className="size-6" strokeWidth={1.5} />
        </div>
        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          404 · structure not found
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          This route is outside the chemical space.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          The page you requested does not exist, or the module has not been
          released yet.
        </p>
        <Button asChild className="mt-6">
          <Link href="/">
            <ArrowLeft className="size-4" />
            Back to the platform
          </Link>
        </Button>
      </div>
    </main>
  );
}
