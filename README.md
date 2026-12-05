# Molecular Intelligence Platform

**AI-driven drug discovery & molecular intelligence.** An end-to-end platform
for molecular analysis, QSAR, ADMET prediction, similarity search and
explainable candidate prioritization.

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=061a23)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![RDKit.js](https://img.shields.io/badge/RDKit.js-WASM-2dd4bf)](https://github.com/rdkit/rdkit)
[![ONNX Runtime](https://img.shields.io/badge/ONNX_Runtime-Web-005CED)](https://onnxruntime.ai)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com)

> **Research use only.** Predictions are hypotheses, not experimental or
> clinical evidence. This platform does not replace wet-lab validation,
> regulatory review or medical judgment.

---

## Why this project

Drug discovery produces many molecules and very few decisions. The platform is
built around one defensible question:

> Given a molecular structure, what can we say about its EGFR inhibitory
> activity, its drug-like profile, its structural neighbours and the limits of
> those statements?

The first release focuses on **EGFR (`CHEMBL203`)** as a QSAR case study. The
S1 audit passed: after strict filtering, the dataset contains **6,557 unique
molecules**, **2,432 Murcko scaffolds**, **807 assays** and **643 documents**.

---

## What is live

| Module | Status | What it does |
|---|---|---|
| **Molecule Explorer** | Live | SMILES validation, 2D depiction, RDKit descriptors, Lipinski/Veber checks, JSON export |
| **Similarity Search** | Live | Morgan 2048 fingerprints, Tanimoto ranking over the 6,557-molecule EGFR audit library |
| **Library Import** | Live | CSV/SDF/SMI batch validation, largest-fragment log, CSV export |
| **Scientific protocol** | Live | Endpoint definition, splits, metrics, applicability domain, limitations |
| **Benchmark Center** | Live partial | Real dataset audit + measured baseline; full benchmark pending S5 |
| **QSAR Engine** | Live baseline | EGFR pIC50 regression + active probability; logistic + ridge, scaffold-validated |
| **ADMET Engine** | In progress | TDC endpoint audit, endpoint-specific models planned |
| **Explainability** | Live (linear) | Exact linear SHAP, global descriptor/bit importance; local contributions in QSAR |
| **Candidate Ranking** | Planned | Configurable multi-criteria prioritization |

The baseline metrics shown in the app are measured. Empty table cells mean "not
measured yet".

---

## S1 result — GO for EGFR

| Metric | Value |
|---|---:|
| ChEMBL release | ChEMBL_37 (2026-05-01) |
| Raw IC50 records | 19,378 |
| Records after strict filters | 8,496 |
| Unique molecules (parent InChIKey) | **6,557** |
| Unique Murcko scaffolds | **2,432** |
| Unique assays / documents | 807 / 643 |
| pIC50 median (range) | 7.14 (4.00–11.00) |
| Active / inactive at 6.0 / 5.5 | 5,073 / 1,000 |
| Approved EGFR drugs for external test | 6 |

Read the full decision memo: [`docs/target_selection_memo.md`](docs/target_selection_memo.md).

The audit is reproducible:

```bash
cd research
uv sync
uv run python scripts/audit_targets.py --target CHEMBL203
```

Artifacts are written to `research/artifacts/audit/egfr/`.

---

## Live QSAR baseline

The TypeScript inference path is live. A Python baseline was trained and
exported to a JSON artifact consumed by the browser:

- **Classification:** logistic regression on Morgan 2048 bits + 12 RDKit
  descriptors, balanced class weights, Platt calibration.
- **Regression:** ridge regression on the same features.
- **Split:** Murcko scaffold 80/10/10 (primary), random split reported
  separately.
- **Preprocessing:** descriptor scalers fitted on the training split only.

| Task | Metric | Scaffold test |
|---|---|---:|
| Classification | ROC-AUC | 0.909 |
| Classification | PR-AUC | 0.978 |
| Classification | MCC | 0.533 |
| Classification | Recall / specificity @ 0.82 | 0.753 / 0.911 |
| Classification | Brier / ECE | 0.101 / 0.085 |
| Regression | MAE / RMSE (pIC50) | 0.723 / 0.978 |
| Regression | R² / Spearman | 0.451 / 0.706 |

These are **baseline** numbers, not the final S5 benchmark. They validate the
end-to-end path: Python training → exported coefficients → RDKit.js features →
TypeScript inference → applicability domain. At the default 0.5 threshold the
model was poorly specific (17.1%); the deployed screening threshold is 0.82,
selected on validation as the highest specificity with sensitivity ≥ 70%. The
calibrated probability and the applicability domain must be read together.

Read the model card: [`docs/model_cards/qsar_baseline_egfr.md`](docs/model_cards/qsar_baseline_egfr.md).

Reproduce:

```bash
cd research
uv sync --extra ml
uv run python scripts/train_qsar_baseline.py
```

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser · 100% TypeScript"]
    UI["Next.js / React UI"]
    RD["RDKit.js WASM"]
    FP["Morgan fingerprints"]
    ONNX["ONNX Runtime Web"]
    SHAP["SHAP / AD / uncertainty"]
    UI --> RD --> FP --> ONNX --> SHAP --> UI
  end

  subgraph Vercel["Vercel"]
    NEXT["Next.js app"]
    STATIC["Static assets · models · benchmarks"]
  end

  subgraph Research["Offline · Python"]
    DATA["ChEMBL / TDC"]
    TRAIN["Cleaning · training · benchmarks"]
    EXPORT["ONNX + feature spec + model card"]
    DATA --> TRAIN --> EXPORT
  end

  EXPORT --> STATIC
  STATIC --> NEXT
  NEXT --> UI
```

**The deployed runtime is 100% React / Node.js / TypeScript.** RDKit.js performs
cheminformatics in the browser and ONNX Runtime Web performs inference. The
Python pipeline is offline only: it builds datasets, trains models and exports
artifacts. There is no Python server on Vercel.

### Stack

| Layer | Choice |
|---|---|
| Framework | Next.js App Router + React + TypeScript |
| UI | Tailwind CSS + Radix + custom scientific components |
| Cheminformatics | RDKit.js (WASM), OpenChemLib fallback |
| ML inference | ONNX Runtime Web |
| Charts | Recharts, Plotly.js (scientific plots) |
| Validation | Zod |
| State | TanStack Query + Zustand |
| Tests | Vitest + Testing Library |
| Deploy | Vercel |
| Research | Python 3.11 + RDKit + scikit-learn / XGBoost / LightGBM / SHAP |

---

## Quick start

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). If port 3000 is occupied,
Next.js prints the available port (for example, 3001).

Useful commands:

```bash
pnpm check       # typecheck + lint + tests + production build
pnpm test        # unit tests
pnpm typecheck   # strict TypeScript
pnpm lint        # ESLint
pnpm build       # production build
pnpm copy:wasm   # refresh the RDKit WASM asset from node_modules
```

The RDKit WASM binary is copied from `node_modules` by the `postinstall` hook
and is intentionally gitignored. Vercel runs the same hook during deployment.

### Vercel preview

```bash
pnpm deploy:preview
```

This creates an anonymous temporary deployment and prints a claim URL. The
preview has been verified end-to-end (landing, Explorer, QSAR inference,
Explainability). For production:

```bash
pnpm dlx vercel@latest login
pnpm dlx vercel@latest link
pnpm deploy:prod
```

See [`docs/deployment.md`](docs/deployment.md) for details.

---

## Repository map

```text
src/
├── app/                 # Next.js routes: landing, platform, marketing
├── components/          # UI, molecule viewer, similarity, layout
├── lib/
│   ├── chem/            # RDKit loader, descriptors, fingerprints, SVG
│   ├── config/          # site + navigation metadata
│   └── utils.ts
├── workers/             # reserved for batch Web Workers
└── styles/

research/                # offline Python pipeline (not deployed)
├── src/mid_research/
│   ├── ingestion/       # ChEMBL client with pagination + retries
│   ├── processing/      # RDKit parsing, parent standardization, scaffolds
│   └── audit/           # S1 target audit
├── scripts/audit_targets.py
└── artifacts/           # gitignored audit outputs

docs/
├── target_selection_memo.md
├── data_cards/egfr_v0.md
└── endpoints/egfr_qsar.md

tests/                   # unit tests for chem helpers and SVG rendering
public/                  # WASM, demo data, model artifacts
```

---

## Scientific principles

1. **One endpoint, frozen before training.** EGFR wild-type, IC50 → pIC50,
   biochemical single-protein assays, confidence ≥ 8.
2. **Scaffold split is primary.** Random splits are reported only as an
   optimistic baseline.
3. **No leakage.** Deduplicate by parent InChIKey before splitting; fit
   transformations on training data only; never tune on test.
4. **Applicability domain and uncertainty are visible.** A prediction without a
   domain flag is an incomplete prediction.
5. **No fabricated metrics.** Measured baseline numbers are shown; pending
   cells remain empty until an artifact exists.
6. **Predictions are hypotheses.** A model probability is not a clinical
   probability of success.

---

## Roadmap

| Phase | Status | Deliverable |
|---|---|---|
| S1 | **Done** | EGFR target audit · GO decision |
| S2 | Next | ChEMBL ingestion + dataset v1 |
| S3 | Planned | Standardization + deduplication |
| S4 | Planned | Descriptors, fingerprints, similarity engine |
| S5 | Baseline live | Full QSAR classification + regression benchmark |
| S6 | Planned | External validation + model cards |
| S7–S8 | Planned | ADMET endpoints |
| S9 | Linear SHAP live | TreeSHAP, bit→substructure mapping, uncertainty |
| S10 | Planned | Candidate ranking |
| S11 | Planned | Reports + benchmark center |
| S12 | Planned | Hardening + Vercel release |
| S13–S14 | Buffer | Scientific review + polish |

Level 2/3 extensions (GNN, molecular transformers, docking, active learning)
are deliberately out of scope for V1.

---

## Limitations

- The QSAR model is ligand-based; it does not see the protein, ATP
  concentration, binding mode or covalent mechanism.
- ChEMBL assays are heterogeneous; ATP concentration and construct details are
  inconsistently reported.
- The dataset is dominated by a few kinase-inhibitor chemotypes.
- Classification is imbalanced: 5,073 active vs 1,000 inactive at the frozen
  thresholds. The default 0.5 threshold was poorly specific (17.1%); the
  deployed screening threshold of 0.82 gives 75.3% recall and 91.1%
  specificity on the scaffold test set.
- The external test set contains six approved drugs; it is a case study, not a
  precise estimate of prospective performance.
- ADMET models are not yet trained; no ADMET result is displayed.
- The live QSAR model is a linear baseline; tree ensembles, graph models and a
  fuller calibration study remain scheduled for S5–S6.
- Explainability is exact for the linear baseline but does not yet include
  TreeSHAP or fingerprint-bit-to-substructure mapping.
- The platform is not a medical device and must not be used for clinical
  decisions.

---

## Data and licenses

- **ChEMBL** — CC BY-SA 4.0; attribution required.
- **Therapeutics Data Commons** — endpoint-specific licenses; documented before
  training.
- **RDKit / RDKit.js** — BSD-3-Clause.
- **Code** — MIT (see [`LICENSE`](LICENSE)); data derivatives retain their
  source licenses.

---

## Citation

If you reference this project, use the metadata in [`CITATION.cff`](CITATION.cff).
