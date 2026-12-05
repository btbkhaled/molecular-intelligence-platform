# Deployment

## Vercel preview without login

Vercel CLI supports anonymous temporary deployments:

```bash
pnpm deploy:preview
```

or directly:

```bash
pnpm dlx vercel@latest deploy --temporary --yes \
  --project molecular-intelligence-platform --create-if-missing
```

The CLI prints a temporary URL and a **claim URL**. The deployment expires
after 60 minutes; open the claim URL to keep it on your account.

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
| `/models/egfr/qsar_baseline.json` | Model coefficients, feature spec, metrics |
| `/models/egfr/training_fingerprints.bin` | Applicability-domain fingerprints |
| `/data/qsar_baseline_summary.json` | Benchmark summary for the UI |

The WASM binary is gitignored and recreated during `pnpm install` / Vercel
build. `vercel.json` sets the WASM MIME type and immutable caching.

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
