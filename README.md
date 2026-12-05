# Molecular Intelligence Platform

<p align="center">
  <img src="marketing/assets/social-card.png" alt="Molecular Intelligence Platform — from structure to decision" width="100%" />
</p>

**AI-driven drug discovery & molecular intelligence.** An end-to-end platform
for molecular analysis, QSAR, ADMET prediction, similarity search and
explainable candidate prioritization.

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=061a23)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![RDKit.js](https://img.shields.io/badge/RDKit.js-WASM-2dd4bf)](https://github.com/rdkit/rdkit)
[![ONNX Runtime](https://img.shields.io/badge/ONNX_Runtime-Web-005CED)](https://onnxruntime.ai)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com)
[![Live demo](https://img.shields.io/badge/live-demo-0d9488?logo=vercel&logoColor=white)](https://molecular-intelligence-platform.vercel.app)

> **Research use only.** Predictions are hypotheses, not experimental or
> clinical evidence. This platform does not replace wet-lab validation,
> regulatory review or medical judgment.

**Live demo:** <https://molecular-intelligence-platform.vercel.app>

**V1 status:** 13/13 acceptance criteria evidenced · [checklist](docs/acceptance.md) ·
[scientific report](reports/scientific_report.md) ·
[portfolio & marketing kit](marketing/README.md).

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

## Presentation of the tool

**Try it live:** <https://molecular-intelligence-platform.vercel.app>

<p align="center">
  <a href="https://molecular-intelligence-platform.vercel.app">
    <img src="marketing/screenshots/01-landing.png" alt="Molecular Intelligence Platform landing page" width="100%" />
  </a>
</p>

| QSAR Engine | ADMET Engine |
|:---:|:---:|
| <img src="marketing/screenshots/05-qsar.png" alt="QSAR Engine with conformal interval and applicability domain" width="100%" /> | <img src="marketing/screenshots/06-admet.png" alt="ADMET Engine with five endpoints" width="100%" /> |
| **QSAR** — XGBoost + LightGBM via ONNX, applicability domain and a 90% conformal interval. | **ADMET** — five endpoints with calibration, applicability domain and conformal flags. |

| Candidate Ranking | Explainability |
|:---:|:---:|
| <img src="marketing/screenshots/08-ranking.png" alt="Candidate Ranking workspace" width="100%" /> | <img src="marketing/screenshots/07-explainability.png" alt="Global TreeSHAP explanations" width="100%" /> |
| **Ranking** — configurable weights, hard filters, stability analysis and HTML/CSV export. | **Explainability** — global TreeSHAP, base value, descriptor and Morgan-bit importance. |

---

### Full product gallery

All 12 production screenshots, the launch/social card, LinkedIn and X copy, the
portfolio blurbs and the 90-second demo script live in the marketing kit:

**→ [Open the full marketing README](marketing/README.md)**

---

## What is live

| Module | Status | What it does |
|---|---|---|
| **Molecule Explorer** | Live | SMILES validation, 2D depiction, RDKit descriptors, Lipinski/Veber checks, JSON export |
| **Similarity Search** | Live | Morgan 2048 fingerprints, Tanimoto ranking over the 6,557-molecule EGFR audit library |
| **Library Import** | Live | CSV/SDF/SMI batch validation, largest-fragment log, CSV export |
| **Scientific protocol** | Live | Endpoint definition, splits, metrics, applicability domain, limitations |
| **Benchmark Center** | Live | S1 audit, six-model QSAR benchmark, five ADMET endpoints, external holdout |
| **QSAR Engine** | Live tree model | XGBoost classifier + LightGBM regressor via ONNX Runtime Web; linear fallback |
| **ADMET Engine** | Live | Solubility, Caco-2, CYP3A4, hERG and Ames via ONNX, with AD |
| **Explainability** | Live | TreeSHAP global for XGBoost, linear surrogate for local, AD + conformal uncertainty |
| **Candidate Ranking** | Live | QSAR + ADMET, configurable weights, hard filters, stability, HTML/CSV |
| **Research Reports** | Live | Ranking HTML/CSV, molecule JSON, benchmark and model-card links |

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

## Deployed QSAR models

The primary live models are now **XGBoost (classification)** and **LightGBM
(regression)**, exported to ONNX and running locally through ONNX Runtime Web:

- **ONNX classifier:** 342 KB, parity max |Δ| = 2.4e-7 vs Python.
- **ONNX regressor:** 677 KB, parity max |Δ| = 0.027 pIC50.
- **Features:** Morgan 2048 bits + 12 RDKit descriptors, scalers fitted on the
  training split only.
- **Split:** Murcko scaffold 80/10/10 with six approved drugs held out.
- **Decision threshold:** 0.86, selected on validation with sensitivity ≥ 70%.

| Task | Metric | Scaffold test |
|---|---|---:|
| Classification | ROC-AUC | 0.937 |
| Classification | PR-AUC | 0.985 |
| Classification | MCC | 0.635 |
| Classification | Recall / specificity | 0.826 / 0.935 |
| Classification | Brier | 0.092 |
| Regression | MAE / RMSE (pIC50) | 0.679 / 0.917 |
| Regression | R² / Spearman | 0.518 / 0.729 |

The **linear baseline remains live as a fallback** and as an interpretable
surrogate for local explanations. It uses logistic regression + ridge on the
same features:

| Task | Metric | Scaffold test |
|---|---|---:|
| Classification | ROC-AUC | 0.909 |
| Classification | PR-AUC | 0.978 |
| Classification | MCC | 0.533 |
| Classification | Recall / specificity @ 0.82 | 0.753 / 0.911 |
| Classification | Brier / ECE | 0.101 / 0.085 |
| Regression | MAE / RMSE (pIC50) | 0.723 / 0.978 |
| Regression | R² / Spearman | 0.451 / 0.706 |

Read the baseline model card: [`docs/model_cards/qsar_baseline_egfr.md`](docs/model_cards/qsar_baseline_egfr.md).

---

## QSAR benchmark v1

Six models were trained on identical features and splits: Dummy, logistic
regression / ridge, Random Forest, XGBoost, LightGBM and MLP. The scaffold split
is the primary estimate; the random split is an optimism check.

| Task | Best scaffold model | Scaffold | Random |
|---|---|---:|---:|
| Classification MCC | XGBoost | 0.635 | 0.515 |
| Classification ROC-AUC | XGBoost | 0.937 | 0.942 |
| Regression RMSE (pIC50) | Random Forest | 0.901 | 0.694 |
| Regression R² | Random Forest | 0.535 | 0.725 |

Key findings:

- **XGBoost** is the best scaffold classifier (MCC 0.635, ROC-AUC 0.937).
- **Random Forest** is the best scaffold regressor (MAE 0.650, RMSE 0.901, R² 0.535).
- Random-split regression R² (0.725) is much higher than scaffold R² (0.535):
  the random split is optimistic, as expected.
- Six approved EGFR inhibitors are held out from all splits. The best regressor
  is close for gefitinib and osimertinib, but strongly under-predicts
  Mobocertinib (observed pIC50 10.65) — a documented external failure mode.
- **XGBoost + LightGBM are deployed** via ONNX Runtime Web. Random Forest is the
  best scaffold regressor, but its ONNX artifact is 74 MB, so it is not
  browser-deployed.

Read the full benchmark card: [`docs/model_cards/qsar_benchmark_v1.md`](docs/model_cards/qsar_benchmark_v1.md).

---

## ADMET benchmark v1

Five endpoint-specific LightGBM models are live through ONNX Runtime Web. They
use official TDC splits, RDKit InChIKey deduplication and a cross-split leakage
check.

| Endpoint | Task | Test metric |
|---|---|---:|
| AqSolDB solubility | Regression | RMSE 1.007 · R² 0.813 |
| Caco-2 permeability | Regression | RMSE 0.425 · R² 0.716 |
| CYP3A4 inhibition | Classification | ROC-AUC 0.899 · MCC 0.635 |
| hERG inhibition | Classification | ROC-AUC 0.773 · MCC 0.560 |
| Ames mutagenicity | Classification | ROC-AUC 0.910 · MCC 0.659 |

The hERG dataset is small (644 molecules after cleaning, 131 test), so its
metrics carry a clear small-data caveat. Each endpoint has its own scaler,
calibration, applicability domain and model metadata.

Read the model card: [`docs/model_cards/admet_benchmark_v1.md`](docs/model_cards/admet_benchmark_v1.md).

---

## Candidate ranking

The ranking workspace combines four visible dimensions:

- **Activity** — normalized QSAR pIC50.
- **ADMET** — desirability of solubility, Caco-2, CYP3A4, hERG and Ames.
- **Properties** — fraction of Lipinski/Veber checks passing.
- **Confidence** — QSAR/ADMET applicability domain and conformal uncertainty.

Weights are configurable, hard filters are explicit, and a stability column shows
the rank range under ±20% activity-weight perturbation. The workspace exports a
CSV and a self-contained HTML report. A composite score is a prioritization aid,
never a decision.

Reproduce:

```bash
cd research
uv sync --extra ml
uv run python scripts/train_qsar_baseline.py
uv run python scripts/train_qsar_benchmark.py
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

Docker:

```bash
docker compose up --build
```

The image builds the standalone Next.js server and copies the RDKit and ONNX
Runtime WASM assets during `postinstall`. It was built and smoke-tested locally.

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

### Vercel preview / production

**Live production:** <https://molecular-intelligence-platform.vercel.app>

The production deployment runs the same browser-local ONNX stack as the local
build. The app previously passed an anonymous temporary preview end-to-end
(landing, Explorer, QSAR inference, Explainability). To redeploy:

```bash
pnpm dlx vercel@latest login
pnpm deploy:preview
pnpm deploy:prod
```

See [`docs/deployment.md`](docs/deployment.md) for details.

---

## Documentation

| Document | Content |
|---|---|
| [`docs/acceptance.md`](docs/acceptance.md) | 13/13 V1 acceptance checklist |
| [`reports/scientific_report.md`](reports/scientific_report.md) | Methods, results, external holdout, limitations |
| [`docs/target_selection_memo.md`](docs/target_selection_memo.md) | EGFR GO/NO-GO decision |
| [`docs/model_cards/qsar_benchmark_v1.md`](docs/model_cards/qsar_benchmark_v1.md) | Six-model QSAR benchmark |
| [`docs/model_cards/admet_benchmark_v1.md`](docs/model_cards/admet_benchmark_v1.md) | Five ADMET endpoints |
| [`docs/architecture.md`](docs/architecture.md) | Runtime/offline boundary and architecture |
| [`docs/reproducibility.md`](docs/reproducibility.md) | Commands, seeds, artifacts |
| [`docs/limitations.md`](docs/limitations.md) | Scientific and technical limits |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Local checks and scientific rules |
| [`CHANGELOG.md`](CHANGELOG.md) | Release history |
| [`marketing/README.md`](marketing/README.md) | Screenshot gallery, launch card, social copy and demo script |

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

marketing/               # screenshots, launch card, social copy, demo script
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
| S5 | Done | Six-model QSAR benchmark v1 |
| S6 | Done | External drug holdout + benchmark model card |
| S7–S8 | Done | 5 ADMET endpoint models + ONNX/AD |
| S9 | Done | Global TreeSHAP + conformal intervals; local bit mapping pending |
| S10 | Done | Candidate ranking + HTML/CSV report |
| S11 | Done | Report center + benchmark evidence |
| S12 | Done | Hardening, Docker, CI, report and Vercel preview |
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
  precise estimate of prospective performance. Mobocertinib (pIC50 10.65) is
  strongly under-predicted by every ligand-based model.
- ADMET models are live, but hERG is small (644 molecules after cleaning) and
  there is no dedicated excretion/clearance endpoint yet. ADMET predictions are
  not safety evidence.
- XGBoost + LightGBM are deployed through ONNX. Random Forest is benchmarked but
  its 74 MB ONNX artifact is not browser-friendly. Graph models remain v2 work.
- Global TreeSHAP is live for the deployed XGBoost classifier. Local
  explanations still use the linear fallback as a surrogate; local TreeSHAP and
  fingerprint-bit-to-substructure mapping remain next steps.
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
