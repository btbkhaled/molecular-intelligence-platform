<div align="center">

<img src="assets/social-card.png" alt="Molecular Intelligence Platform — from structure to decision" width="100%" />

# Molecular Intelligence Platform

### An end-to-end, browser-local AI drug discovery workspace — built around one target, one endpoint and a validation protocol designed to survive review.

**[Open the live demo →](https://molecular-intelligence-platform.vercel.app)**

<p>
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=061a23" />
  <img alt="RDKit" src="https://img.shields.io/badge/RDKit.js-WASM-0f766e?style=flat-square" />
  <img alt="ONNX" src="https://img.shields.io/badge/ONNX_Runtime_Web-browser_local-005CED?style=flat-square&logo=onnx&logoColor=white" />
  <img alt="Tests" src="https://img.shields.io/badge/tests-20_passing-15803d?style=flat-square" />
  <img alt="Version" src="https://img.shields.io/badge/version-v1.0.0-0d9488?style=flat-square" />
  <img alt="Research use only" src="https://img.shields.io/badge/research_use_only-not_for_clinical_decisions-b45309?style=flat-square" />
  <a href="https://molecular-intelligence-platform.vercel.app"><img alt="Live demo" src="https://img.shields.io/badge/live_demo-open-0d9488?style=flat-square&logo=vercel&logoColor=white" /></a>
</p>

<p>
  <a href="#the-30-second-pitch">Pitch</a> ·
  <a href="#product-gallery">Gallery</a> ·
  <a href="#measured-results">Results</a> ·
  <a href="#scientific-guardrails">Science</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#run-it-locally">Run it</a> ·
  <a href="#limitations">Limitations</a>
</p>

</div>

---

## The 30-second pitch

Most molecular ML demos stop at a notebook and an optimistic random split. This
one goes from **ChEMBL audit → curated dataset → scaffold-aware benchmark →
calibrated models → conformal uncertainty → explainability → multi-criteria
ranking → exportable report**, then ships the whole thing as a TypeScript web
application where every prediction runs **in the browser**.

- **6,557** curated EGFR molecules from ChEMBL_37, **2,432** Murcko scaffolds.
- **XGBoost classifier** at **0.937 ROC-AUC / 0.635 MCC** on a scaffold split.
- **Five ADMET endpoints** trained on official TDC splits, with leakage checks.
- **Conformal prediction** for regression intervals and classification sets.
- **Global TreeSHAP** for the deployed XGBoost model; linear surrogate for local QSAR views.
- **Five ONNX models** in the browser via ONNX Runtime Web — no Python server, no molecule upload.
- **Ranking workspace** with configurable weights, hard filters, stability analysis and HTML/CSV export.

> **Research use only.** These are hypotheses generated from public data, not
> experimental measurements, safety assessments or clinical evidence.

---

## Product gallery

All screenshots were captured from the **production build** on 5 December 2026
with `marketing/capture-screenshots.mjs` (Google Chrome, 1600×1000 @2x, dark
theme, resized to 2400 px on the long edge).

### Landing — one target, one endpoint, one clear promise

<img src="screenshots/01-landing.png" alt="Landing page" width="100%" />

The landing page makes the scientific scope explicit before asking for a
prediction: EGFR wild type, IC50 → pIC50, scaffold split, research use only.

### Molecule Explorer — validate first, predict second

<img src="screenshots/02-explorer.png" alt="Molecule Explorer" width="100%" />

RDKit.js validates the structure, selects the parent fragment, computes
descriptors and renders the 2D depiction locally. The export is a JSON audit
trail, not a screenshot of a number.

### Similarity Search — the chemistry behind the prediction

<img src="screenshots/03-similarity.png" alt="Similarity Search" width="100%" />

A 6,557-molecule Morgan/Tanimoto index returns the nearest analogues, known
pIC50 and activity bands. Similarity is presented as a structural heuristic, not
as evidence of activity.

### Library Import — traceable batch processing

<img src="screenshots/04-library.png" alt="Library Import" width="100%" />

CSV, SDF and SMI imports keep the largest fragment, log salt stripping, reject
invalid records with the RDKit error and export a processed CSV. The demo file
contains seven valid molecules and one deliberate invalid control.

### QSAR Engine — a prediction with its own error bars

<img src="screenshots/05-qsar.png" alt="QSAR Engine" width="100%" />

Gefitinib is predicted at **pIC50 7.58**, active probability **89.3%**, with an
in-domain flag (max Tanimoto 0.857) and a **90% conformal interval of 6.17–8.99**.
The model provenance card exposes training size, split, threshold and model
family. The conformal interval is wide because scaffold generalization is hard —
that is the point.

### ADMET Engine — five endpoints, five applicability domains

<img src="screenshots/06-admet.png" alt="ADMET Engine" width="100%" />

Solubility, Caco-2, CYP3A4, hERG and Ames predictions are shown with calibrated
probabilities, endpoint-specific test metrics, conformal intervals and
applicability-domain flags. hERG is deliberately labelled as a data-limited flag,
not a safety verdict.

### Explainability — global evidence, not decorative bars

<img src="screenshots/07-explainability.png" alt="Explainability" width="100%" />

Global TreeSHAP for the deployed XGBoost classifier: base value **1.65
log-odds**, top descriptors **cLogP, TPSA, Fraction Csp3**, and Morgan-bit
importance with the honest caveat that bit-to-substructure mapping is future
work.

### Candidate Ranking — a prioritization aid, not a decision

<img src="screenshots/08-ranking.png" alt="Candidate Ranking" width="100%" />

Four visible dimensions (activity, ADMET, properties, confidence), configurable
weights, hard filters, a stability range under ±20% activity-weight perturbation
and CSV/HTML export. Excluded molecules stay in the table with their reasons.

### Benchmark Center — results, not placeholders

<img src="screenshots/09-benchmarks.png" alt="Benchmark Center" width="100%" />

The audit, six-model QSAR benchmark, external drug holdout and five ADMET
endpoints appear only when a reproducible artifact exists. Random-split optimism
is shown next to the primary scaffold estimate.

### Report Center — evidence that leaves the app

<img src="screenshots/10-reports.png" alt="Report Center" width="100%" />

Ranking exports carry weights, per-dimension scores, flags and the research-use
disclaimer. Molecule and benchmark exports link back to the same artifacts.

### Methodology — every number has a protocol

<img src="screenshots/11-methodology.png" alt="Methodology" width="100%" />

Endpoint definition, split strategy, metrics, applicability domain, calibration
and limitations are documented as product surface, not buried in a PDF.

### Responsive — the same rigor on a phone

<img src="screenshots/12-mobile-landing.png" alt="Mobile landing page" width="42%" />

The landing page, structure input and methodology remain usable on a 393 px
viewport. Heavy inference still runs locally on the device.

---

## Measured results

### QSAR — primary Murcko scaffold split

**Classification** (669 test molecules, 81.6% active)

| Model | ROC-AUC | PR-AUC | MCC | Recall | Specificity | Brier |
|---|---:|---:|---:|---:|---:|---:|
| Dummy | 0.500 | 0.816 | 0.000 | 1.000 | 0.000 | 0.151 |
| Logistic regression | 0.909 | 0.978 | 0.532 | 0.753 | 0.911 | 0.109 |
| Random Forest | 0.936 | 0.985 | 0.582 | 0.808 | 0.894 | 0.085 |
| **XGBoost · deployed** | **0.937** | **0.985** | **0.635** | **0.826** | **0.935** | 0.092 |
| LightGBM | 0.936 | 0.985 | 0.578 | 0.784 | 0.927 | 0.088 |
| MLP | 0.899 | 0.973 | 0.514 | 0.769 | 0.862 | 0.104 |

**Regression** (506 test molecules)

| Model | MAE | RMSE | R² | Spearman |
|---|---:|---:|---:|---:|
| Dummy | 1.124 | 1.321 | −0.000 | — |
| Ridge | 0.807 | 1.118 | 0.283 | 0.652 |
| **Random Forest** | **0.650** | **0.901** | **0.535** | **0.738** |
| XGBoost | 0.692 | 0.923 | 0.511 | 0.723 |
| **LightGBM · deployed** | **0.679** | **0.917** | **0.518** | **0.729** |
| MLP | 0.700 | 0.967 | 0.464 | 0.724 |

The best regressor (Random Forest) is *not* deployed: its ONNX artifact is
74 MB. LightGBM is deployed at 677 KB with a negligible loss in accuracy and a
much better browser payload. That trade-off is documented rather than hidden.

### External drug holdout

| Drug | Observed pIC50 | Random Forest prediction | Error |
|---|---:|---:|---:|
| Mobocertinib | 10.65 | 7.38 | −3.27 |
| Afatinib | 8.86 | 8.60 | −0.26 |
| Lapatinib | 7.87 | 7.67 | −0.20 |
| Gefitinib | 7.69 | 7.64 | −0.05 |
| Osimertinib | 7.60 | 7.60 | −0.00 |
| Erlotinib | 7.58 | 8.27 | +0.69 |

Mobocertinib is strongly under-predicted. That failure is more informative than
a perfect-looking table: a ligand-based model cannot recover an activity extreme
outside its training response range. Six drugs are descriptive evidence, not a
prospective validation study.

### ADMET — official TDC test splits after deduplication

| Endpoint | Task | Test size | Primary metric |
|---|---|---:|---|
| AqSolDB solubility | Regression | 1,996 | RMSE **1.007** · R² **0.813** |
| Caco-2 permeability | Regression | 182 | RMSE **0.425** · R² **0.716** |
| CYP3A4 inhibition | Classification | 2,466 | ROC-AUC **0.899** · MCC **0.635** |
| hERG inhibition | Classification | 131 | ROC-AUC **0.773** · MCC **0.560** |
| Ames mutagenicity | Classification | 1,453 | ROC-AUC **0.910** · MCC **0.659** |

hERG is the weakest endpoint and has the smallest test set. It is presented as a
liability flag, not a cardiotoxicity assessment.

### Uncertainty and explanations

| Artifact | Value |
|---|---:|
| QSAR split-conformal regression quantile (90%) | **1.41 pIC50** |
| QSAR split-conformal classification quantile (90%) | **0.751** |
| QSAR conformal calibration set | 633 molecules |
| QSAR classification calibration set | 474 molecules |
| TreeSHAP base value | **1.65 log-odds** |
| TreeSHAP sample | 1,000 training molecules |

---

## Scientific guardrails

| Guardrail | Implementation |
|---|---|
| **Scaffold-first validation** | Murcko scaffold split is the primary estimate; random split is reported only as an optimistic baseline. |
| **External holdout** | Six approved EGFR inhibitors removed from all training/validation/test splits. |
| **Leakage control** | InChIKey deduplication and cross-split duplicate removal for TDC endpoints. |
| **Applicability domain** | Maximum Morgan Tanimoto similarity to training molecules, with in-domain / borderline / out-of-domain flags. |
| **Calibration** | QSAR probabilities calibrated; ADMET probabilities calibrated with Brier/ECE reported. |
| **Conformal uncertainty** | Split-conformal intervals for regression and conformal sets for classification. |
| **Explainability** | Global TreeSHAP for the deployed XGBoost classifier; local linear surrogate explicitly labelled. |
| **Auditability** | Dataset manifest, model specs, benchmark JSON, model cards, data cards and a scientific report. |
| **No fabricated metrics** | Every displayed metric comes from a checked-in reproducible artifact. |

The external holdout and the wide conformal intervals are not weaknesses to hide.
They are the evidence that the evaluation is doing its job.

---

## Architecture

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Browser · Next.js App Router · React · TypeScript                   │
│                                                                     │
│  SMILES ──► RDKit.js WASM ──► descriptors + Morgan fingerprint      │
│                    │                                                │
│                    ├──► ONNX Runtime Web                            │
│                    │      ├── XGBoost EGFR classifier (342 KB)      │
│                    │      ├── LightGBM EGFR regressor (677 KB)      │
│                    │      └── 5 ADMET LightGBM models (~3.4 MB)     │
│                    │                                                │
│                    └──► applicability domain · conformal · ranking  │
│                                                                     │
│  Static artifacts in /public · no server-side molecule upload       │
└─────────────────────────────────────────────────────────────────────┘
                                  ▲
                                  │ exported ONNX + JSON specs
┌─────────────────────────────────────────────────────────────────────┐
│ Offline research pipeline · Python · never shipped to the browser   │
│                                                                     │
│  ChEMBL_37 / TDC ──► standardization ──► dedup ──► splits ──► train │
│                         │                                        │   │
│                         └──► benchmark JSON · model cards · SHAP  │   │
└─────────────────────────────────────────────────────────────────────┘
```

**Runtime:** Next.js 16, React, TypeScript, Tailwind, RDKit.js, ONNX Runtime Web.
**Research:** Python, RDKit, scikit-learn, XGBoost, LightGBM, SHAP, PyTDC, UMAP.
**Delivery:** Vercel-compatible static/serverless build; Docker standalone image;
GitHub Actions CI.

### Repository map

| Path | Purpose |
|---|---|
| `src/app` | 16 application routes |
| `src/components` | Explorer, QSAR, ADMET, ranking, reports, UI shell |
| `src/lib/ml` | ONNX inference, applicability domain, conformal logic |
| `public/models` | Deployed ONNX artifacts and JSON specs |
| `public/data` | Similarity index, chemical space, benchmarks, TreeSHAP |
| `research/` | Offline audit, training, export and analysis scripts |
| `docs/` | Model cards, data cards, methodology, reproducibility, acceptance |
| `reports/` | Scientific report and benchmark artifacts |
| `marketing/` | Screenshots, social card, launch copy and capture script |

---

## Run it locally

```bash
# Requirements: Node 22+, pnpm 12+
pnpm install
pnpm dev
```

Open <http://localhost:3000>. The first load downloads RDKit WASM and the ONNX
models; inference then runs locally.

```bash
pnpm check     # typecheck + lint + 20 unit tests + production build
pnpm build
pnpm start
```

Docker:

```bash
docker compose up --build
```

The image builds a standalone Next.js server, copies the RDKit/ONNX Runtime WASM
assets and was smoke-tested with a live QSAR prediction.

### Deploy to Vercel

```bash
pnpm dlx vercel@latest login
pnpm deploy:preview
pnpm deploy:prod
```

The application is Vercel-compatible. A temporary preview was validated
end-to-end during V1; production deployment requires the account owner’s login.

---

## Reproducibility

```bash
# S1 target audit
cd research
uv sync
uv run python scripts/audit_targets.py --target CHEMBL203

# QSAR benchmark + ONNX export
uv sync --extra ml
uv run python scripts/train_qsar_baseline.py
uv run python scripts/train_qsar_benchmark.py
uv run python scripts/export_qsar_onnx.py

# ADMET endpoints
uv run python scripts/train_admet_benchmark.py
```

Full commands, seeds and artifact versions:
[`docs/reproducibility.md`](../docs/reproducibility.md) ·
[`reports/scientific_report.md`](../reports/scientific_report.md) ·
[`docs/acceptance.md`](../docs/acceptance.md).

---

## What this project demonstrates

- **Scientific rigor over leaderboard vanity.** Scaffold split first, external
  failure reported, uncertainty kept wide, hERG kept small and labelled.
- **Production ML engineering.** ONNX export, numerical parity checks, WASM
  runtime, static artifact versioning, browser-local inference.
- **Full-stack product thinking.** 16 routes, a coherent design system, batch
  import, ranking, exports and documentation that a reviewer can audit.
- **Research-to-product translation.** A Python training pipeline becomes a
  TypeScript application without a Python inference server.
- **Honest communication.** Model cards, data cards, limitations and a
  research-use-only posture are part of the interface.

---

## Limitations

- Ligand-based models do not see the protein, ATP concentration, binding mode or
  covalent mechanism.
- ChEMBL assay heterogeneity is only partially controlled.
- The external holdout contains six drugs; it is descriptive, not prospective.
- hERG and Caco-2 test sets are small.
- TreeSHAP is global; local QSAR explanations use a linear surrogate.
- Morgan-bit → substructure mapping is future work.
- The ranking composite is a prioritization aid, not a decision.
- **Research use only.** Not a medical device, clinical tool or regulatory
  submission.

---

## Marketing assets

| Asset | Path |
|---|---|
| Launch / social card (1200×630) | [`assets/social-card.png`](assets/social-card.png) |
| Product screenshots | [`screenshots/`](screenshots) |
| Screenshot capture script | [`capture-screenshots.mjs`](capture-screenshots.mjs) |
| Demo library with invalid control | [`demo-library.csv`](demo-library.csv) |
| LinkedIn launch copy | [`social/linkedin-post.md`](social/linkedin-post.md) |
| X / Twitter thread | [`social/x-thread.md`](social/x-thread.md) |
| Portfolio blurbs | [`social/portfolio-blurb.md`](social/portfolio-blurb.md) |
| 90-second demo script | [`demo-script.md`](demo-script.md) |

Re-capture the gallery against a running production build:

```bash
pnpm build
pnpm start -p 3200
node marketing/capture-screenshots.mjs
```

The script uses `playwright-core` with the local Google Chrome installation and
resizes images with macOS `sips`. Override `APP_URL` and `CHROME_PATH` for other
environments.

### Asset usage

Screenshots and launch copy may be reused to present this project with
attribution. Code is MIT licensed. Datasets retain their original licenses:
ChEMBL (CC BY-SA 4.0) and Therapeutics Data Commons (see upstream terms). Do not
present any output as clinical, regulatory or experimental evidence.

---

<div align="center">

**Built as Signature Project 01 — Pharmaceutical AI Engineering.**

`ChEMBL` · `RDKit` · `XGBoost` · `LightGBM` · `ONNX` · `Next.js` · `TypeScript`

</div>
