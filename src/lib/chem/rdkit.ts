import type { MainModule } from "@rdkit/rdkit";

let rdkitPromise: Promise<MainModule> | null = null;

/**
 * Loads the RDKit WASM module once per browser session.
 *
 * The WASM binary is served from /public/rdkit/RDKit_minimal.wasm so it can be
 * cached by the CDN and does not have to be bundled by Next.js.
 */
export function loadRDKit(): Promise<MainModule> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("RDKit.js can only be loaded in the browser."));
  }

  if (!rdkitPromise) {
    rdkitPromise = import("@rdkit/rdkit").then(({ default: initRDKitModule }) =>
      initRDKitModule({
        locateFile: (path: string) => {
          if (path.endsWith(".wasm")) {
            return "/rdkit/RDKit_minimal.wasm";
          }
          return path;
        },
      }),
    );
  }

  return rdkitPromise;
}

export function resetRDKitLoader() {
  rdkitPromise = null;
}
