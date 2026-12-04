# Architecture

## 1. The boundary that matters

The project has two runtime contexts:

| Context | Language | Deployed? | Responsibility |
|---|---|---|---|
| **Web application** | React / Node.js / TypeScript | Yes, Vercel | UI, validation, descriptors, inference, explanations |
| **Research pipeline** | Python 3.11 | No | Data audit, training, benchmarking, ONNX export |

This boundary is deliberate. The scientific ecosystem for QSAR and ADMET
training is Python (RDKit, scikit-learn, XGBoost, LightGBM, SHAP). The deployed
application does not need a Python server: it runs the same chemistry in the
browser through RDKit.js and runs exported models through ONNX Runtime Web.

```text
ChEMBL / TDC
    │
    ▼
research/ (offline Python)
    │  cleaning · standardization · training · benchmarking
    ▼
ONNX models + feature_spec.json + model_card.json + benchmark.json
    │
    ▼
public/models · Vercel Blob · static benchmark data
    │
    ▼
Next.js app (Vercel)
    │
    ├── RDKit.js WASM → canonical SMILES, descriptors, Morgan fingerprints
    ├── ONNX Runtime Web → QSAR / ADMET inference
    └── TypeScript → applicability domain, uncertainty, ranking, reports
```

## 2. Why no Python backend

Vercel is optimised for Next.js, static assets and lightweight serverless
functions. A Streamlit or FastAPI container with RDKit, XGBoost, LightGBM and
SHAP would face bundle-size, cold-start and duration constraints. Moving
inference to the browser:

- removes serverless cold starts from the interactive path;
- keeps model artifacts static and cacheable;
- scales with the user's device;
- avoids running a Python service for a portfolio application.

The trade-off is that batch size is bounded by the browser and model artifacts
must be downloaded. This is acceptable for single-molecule analysis and small
libraries. A production deployment with large virtual screening campaigns would
move inference to a dedicated service.

## 3. Request flow

```text
User enters SMILES
    │
    ▼
RDKit.js get_mol() ── invalid ──► clear error message
    │ valid
    ▼
canonical SMILES · InChIKey · descriptors · 2D SVG · Morgan 2048
    │
    ▼
feature_spec.json → deterministic feature vector
    │
    ▼
ONNX Runtime Web → prediction (classification or regression)
    │
    ▼
applicability domain · calibration · uncertainty · SHAP
    │
    ▼
React result cards → JSON / HTML report
```

## 4. Vercel deployment

| Concern | Decision |
|---|---|
| Framework | Next.js App Router, Node runtime for route handlers |
| Static assets | `public/rdkit`, `public/models`, `public/data` |
| WASM | Served with `application/wasm` and immutable caching |
| API | Route Handlers only for light metadata / future persistence |
| Database | Neon Postgres + Drizzle (planned for saved analyses) |
| Blob | Vercel Blob for larger model artifacts and reports (planned) |
| Rate limiting | Upstash Redis for public prediction endpoints (planned) |
| Secrets | Environment variables only; never shipped to the client |

`vercel.json` sets WASM MIME type and cache headers. The RDKit binary is copied
from `node_modules` by `postinstall`, so it is not committed.

## 5. Feature parity is a scientific requirement

A model trained in Python must receive the same features at inference in
TypeScript. The platform therefore fixes:

- Morgan radius and bit count;
- descriptor names and order;
- missing-value policy;
- scaling parameters (stored in `feature_spec.json`);
- RDKit version used for training and the RDKit.js version used in the browser.

A parity test compares Python RDKit and RDKit.js fingerprints on a fixture set.
If parity fails, the model is not released to the application.

## 6. Explainability strategy

| Model family | Explanation |
|---|---|
| Linear / logistic | Exact LinearSHAP in TypeScript |
| Tree ensembles | TreeSHAP port or precomputed explanations for the demo set |
| Neural networks | Permutation importance or sampled KernelSHAP; documented as approximate |

Fingerprint bits are mapped back to substructures with RDKit.js so the user sees
chemistry, not just bit indices.

## 7. Applicability domain

Two complementary signals:

1. **Similarity** — maximum Tanimoto to the training set using Morgan 2048.
2. **Descriptor distance** — k-nearest-neighbour distance in scaled descriptor
   space, with thresholds fitted on training data only.

The result is a three-level flag: `in-domain`, `borderline`, `out-of-domain`.
Out-of-domain predictions remain visible but are never presented as reliable.

## 8. Repository layout

```text
src/
├── app/                     # Routes and route groups
│   ├── (marketing)/         # Methodology, references
│   └── (platform)/          # Explorer, similarity, QSAR, ADMET, ranking
├── components/
│   ├── ui/                  # Design-system primitives
│   ├── molecule/            # Input, viewer, explorer
│   ├── similarity/          # Tanimoto search
│   ├── prediction/          # Prediction cards, AD badge, uncertainty
│   ├── ranking/             # Weight controls, ranking table
│   ├── benchmarks/          # Metric cards, model cards
│   └── shared/              # States, placeholders, disclaimers
├── lib/
│   ├── chem/                # RDKit loader, descriptors, fingerprints, SVG
│   ├── config/              # Site and navigation metadata
│   └── utils.ts
└── app/api/                 # Route handlers (future persistence / metadata)

research/
├── src/mid_research/
│   ├── ingestion/           # ChEMBL client
│   ├── processing/          # RDKit parsing, parent standardization, scaffolds
│   └── audit/               # S1 target audit
├── scripts/                 # audit, build dataset, train, export
└── artifacts/               # gitignored

docs/                        # Memo, data cards, endpoint definitions, ADRs
tests/                       # Vitest unit tests
```

## 9. Architecture decisions

| ID | Decision | Rationale |
|---|---|---|
| ADR-001 | Local-first development | Fast iteration; no cloud dependency during science |
| ADR-002 | TypeScript runtime | Vercel-native, single language for UI and inference |
| ADR-003 | Offline Python research | Scientific ecosystem and reproducibility |
| ADR-004 | RDKit.js in the browser | Same chemistry without a Python server |
| ADR-005 | ONNX Runtime Web | Portable, framework-independent inference |
| ADR-006 | Scaffold split primary | Honest generalization estimate |
| ADR-007 | No fabricated metrics | Scientific credibility |
| ADR-008 | Research use only | Ethical and regulatory clarity |

## 10. Known risks

| Risk | Mitigation |
|---|---|
| RDKit Python/JS feature mismatch | Parity tests before release |
| ONNX conversion changes predictions | Python vs ONNX parity tests |
| SHAP in TypeScript is complex | Linear/TreeSHAP first; precompute demo explanations |
| Large model artifacts | Quantization, lazy loading, Vercel Blob |
| Browser memory on large libraries | Web Workers and batch limits |
| Assay heterogeneity | Documented endpoint, sensitivity analysis |
| Class imbalance | PR-AUC, MCC, calibration, class weights |
