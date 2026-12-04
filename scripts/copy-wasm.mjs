import { copyFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const source = path.join(root, "node_modules", "@rdkit", "rdkit", "dist", "RDKit_minimal.wasm");
const targetDir = path.join(root, "public", "rdkit");
const target = path.join(targetDir, "RDKit_minimal.wasm");

await mkdir(targetDir, { recursive: true });

if (!existsSync(source)) {
  console.warn("[copy-wasm] RDKit WASM not found. Run pnpm install first.");
  process.exit(0);
}

await copyFile(source, target);
console.log("[copy-wasm] Copied RDKit_minimal.wasm to public/rdkit/.");
