import { copyFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const sourceDir = path.join(root, "node_modules", "onnxruntime-web", "dist");
const targetDir = path.join(root, "public", "ort");
const files = ["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"];

await mkdir(targetDir, { recursive: true });

for (const file of files) {
  const source = path.join(sourceDir, file);
  if (!existsSync(source)) {
    console.warn(`[copy-ort] Missing ${file}; run pnpm install first.`);
    continue;
  }
  await copyFile(source, path.join(targetDir, file));
  console.log(`[copy-ort] Copied ${file}.`);
}
