# Deployment

## Vercel production

**Live URL:** <https://molecular-intelligence-platform.vercel.app>

The production project is `molecular-intelligence-platform` under
`khaleds-projects-212382b4`. Deployment protection is disabled for the public
portfolio URL; the ONNX models and RDKit WASM assets are served from `/public`
with immutable cache headers.

## Vercel preview

An anonymous temporary deployment was used during development and verified
end-to-end. Anonymous temporary deployments are limited and now require a
Vercel account.

```bash
pnpm dlx vercel@latest login
pnpm deploy:preview
```

For production:

```bash
pnpm deploy:prod
```

### Verified on the temporary preview

- Landing page renders.
- RDKit.js WASM loads from `/rdkit/RDKit_minimal.wasm`.
- Molecule Explorer renders a structure and descriptors.
- QSAR page loads `qsar_baseline.json` and `training_fingerprints.bin`.
- QSAR inference runs in the browser with no console errors.
- Explainability page renders global linear SHAP.

## Production deployment

```bash
pnpm dlx vercel@latest login
pnpm dlx vercel@latest link
pnpm deploy:prod
```

`vercel link` associates the local folder with a Vercel project. Production
deployments persist and can use a custom domain.

## What Vercel serves

| Path | Content |
|---|---|
| `/` and app routes | Next.js App Router |
| `/rdkit/RDKit_minimal.wasm` | RDKit.js WASM, copied by `postinstall` |
| `/models/egfr/qsar_baseline.json` | Linear fallback coefficients, feature spec, metrics |
| `/models/egfr/training_fingerprints.bin` | Linear fallback applicability-domain fingerprints |
| `/models/egfr/onnx/xgboost_classifier.onnx` | Deployed XGBoost classifier (342 KB) |
| `/models/egfr/onnx/lightgbm_regressor.onnx` | Deployed LightGBM regressor (677 KB) |
| `/models/egfr/onnx/qsar_tree_spec.json` | Tree feature scalers, calibration, metrics, AD |
| `/models/egfr/onnx/tree_training_fingerprints.bin` | Tree applicability-domain fingerprints |
| `/data/qsar_baseline_summary.json` | Linear baseline benchmark summary |
| `/data/qsar_benchmark_summary.json` | Six-model QSAR benchmark summary |
| `/models/admet/*.onnx` | Five ADMET endpoint models (0.2–0.7 MB each) |
| `/models/admet/admet_spec.json` | ADMET feature scalers, calibration, metrics, AD |
| `/models/admet/*_fingerprints.bin` | Per-endpoint applicability-domain fingerprints |
| `/data/admet_summary.json` | ADMET benchmark summary |
| `/ort/*` | ONNX Runtime Web WASM assets, copied by `postinstall` |

The RDKit and ONNX Runtime WASM binaries are gitignored and recreated during
`pnpm install` / Vercel build by the `postinstall` script. `vercel.json` sets
the WASM MIME types and immutable caching. The two ONNX model files are small
enough to ship as static assets; the 74 MB Random Forest artifact is not.

## Environment variables

No variable is required for the current app.

| Variable | Use |
|---|---|
| `NEXT_PUBLIC_APP_URL` | Canonical URL for metadata, sitemap and robots |

## Constraints

- There is no Python server on Vercel. Inference is client-side.
- Keep each interactive model artifact small; lazy-load it on the relevant page.
- If artifacts exceed the practical static-asset budget, move them to Vercel
  Blob and update the model registry path.
- Temporary deployments expire; claim them or redeploy.
