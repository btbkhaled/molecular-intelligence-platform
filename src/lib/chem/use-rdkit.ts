"use client";

import * as React from "react";
import type { MainModule } from "@rdkit/rdkit";

import { loadRDKit } from "@/lib/chem/rdkit";

type RDKitState =
  | { status: "loading"; rdkit: null; error: null }
  | { status: "ready"; rdkit: MainModule; error: null }
  | { status: "error"; rdkit: null; error: Error };

export function useRDKit(): RDKitState {
  const [state, setState] = React.useState<RDKitState>({
    status: "loading",
    rdkit: null,
    error: null,
  });

  React.useEffect(() => {
    let active = true;

    loadRDKit()
      .then((rdkit) => {
        if (active) {
          setState({ status: "ready", rdkit, error: null });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setState({
            status: "error",
            rdkit: null,
            error: error instanceof Error ? error : new Error("Failed to load RDKit.js"),
          });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return state;
}
