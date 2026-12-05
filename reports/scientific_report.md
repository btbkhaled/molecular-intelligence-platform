# Molecular Intelligence Platform — Scientific Report v1

**Date:** 5 December 2026  
**Target:** EGFR wild type (`CHEMBL203`)  
**Data:** ChEMBL_37 (2026-05-01) + Therapeutics Data Commons  
**Status:** Research use only. Not a clinical, regulatory or safety decision tool.

---

## Abstract

The Molecular Intelligence Platform integrates molecular ingestion, RDKit
standardization, descriptor and fingerprint engineering, QSAR, ADMET,
applicability-domain analysis, conformal uncertainty, TreeSHAP explanations and
multi-criteria candidate ranking. The first case study is EGFR wild-type
inhibitory activity. After a strict ChEMBL audit, 6,557 unique molecules and
2,432 Murcko scaffolds were retained. On the primary scaffold split, XGBoost
achieved a classification MCC of 0.635 and ROC-AUC of 0.937; Random Forest
achieved a pIC50 RMSE of 0.901 and R² of 0.535. Five ADMET endpoints were trained
on official TDC splits. The deployed TypeScript runtime uses ONNX Runtime Web
for inference; no Python server is required.

---

## 1. Scientific objective

The platform answers a narrow question:

> Given a molecular structure, what can we say about its EGFR inhibitory
> activity, its drug-like profile, its ADMET liabilities and the limits of those
> statements?

It does not claim to discover a drug or replace experimental validation. It
reduces the search space and makes uncertainty explicit.

---

## 2. Data

### 2.1 EGFR QSAR dataset

| Item | Value |
|---|---:|
| Source | ChEMBL_37 (2026-05-01) |
| Target | EGFR wild type, `CHEMBL203` |
| Raw IC50 records with pChEMBL | 19,378 |
| After strict filters | 8,496 |
| Unique molecules (parent InChIKey) | 6,557 |
| Unique Murcko scaffolds | 2,432 |
| Unique assays / documents | 807 / 643 |
| pIC50 median (range) | 7.14 (4.00–11.00) |
| Active / inactive at 6.0 / 5.5 | 5,073 / 1,000 |

**Endpoint definition.** IC50 with pChEMBL, exact relation, standard flag 1,
biochemical single-protein assays, confidence ≥ 8, no mutants, no cell-based
assays, no flagged duplicates. Structures are parent-standardized and
deduplicated by InChIKey; measurements are aggregated by median pIC50.

**Splits.** Random stratified, Murcko scaffold (primary), and an external
holdout of six approved EGFR inhibitors. The external drugs are removed from all
training/validation/test splits.

### 2.2 ADMET datasets

Official TDC splits are used. Structures are canonicalized with RDKit,
deduplicated by InChIKey within each split, and cross-split duplicates are
removed from train/validation to prevent leakage.

| Endpoint | Task | Train / test | Label |
|---|---|---:|---|
| AqSolDB solubility | Regression | 6,986 / 1,996 | log mol/L |
| Caco-2 permeability | Regression | 625 / 182 | log Papp (cm/s) |
| CYP3A4 inhibition | Classification | 8,628 / 2,466 | binary |
| hERG inhibition | Classification | 447 / 131 | binary |
| Ames mutagenicity | Classification | 5,070 / 1,453 | binary |

hERG is retained because cardiotoxicity is a critical liability, but its small
size is a documented limitation.

---

## 3. Methods

### 3.1 Features

- Morgan fingerprint, radius 2, 2,048 bits.
- 12 RDKit descriptors: molecular weight, Crippen cLogP, TPSA, Lipinski HBD/HBA,
  rotatable bonds, ring count, aromatic rings, fraction Csp3, heteroatoms,
  heavy atoms and Labute ASA.
- Descriptor scalers are fitted on the training split only.
- Morgan bit order is least-significant-bit first, matching RDKit.js output and
  the exported ONNX models.

### 3.2 Models

QSAR: Dummy, logistic regression / ridge, Random Forest, XGBoost, LightGBM and
MLP. ADMET: Dummy and LightGBM per endpoint.

Hyperparameters are sensible defaults, not an exhaustive search. The benchmark
gate is a fair comparison on identical splits, not the most complex model.

### 3.3 Validation

- Random split: classical baseline, optimistic.
- **Murcko scaffold split: primary generalization estimate.**
- External drug holdout: six approved EGFR inhibitors.
- ADMET: official TDC splits after deduplication and leakage checks.

Classification metrics: ROC-AUC, PR-AUC, MCC, F1, recall, specificity, Brier and
ECE. Regression metrics: MAE, RMSE, R², Pearson and Spearman. The QSAR
classification threshold is selected on validation by maximizing specificity
subject to sensitivity ≥ 70%. ADMET classification uses calibrated
probabilities and a 0.5 threshold.

### 3.4 Applicability domain

Maximum Morgan Tanimoto similarity to the training set plus a three-level flag:
in-domain, borderline, out-of-domain. QSAR uses the union of the deployed
classifier and regressor training sets; each ADMET endpoint uses a 1,000-molecule
training sample.

### 3.5 Uncertainty

Split conformal prediction:

- QSAR regression: 90% interval from validation absolute residuals.
- QSAR classification: conformal set from validation nonconformity scores.
- ADMET regression/classification: endpoint-specific conformal quantiles.

### 3.6 Explainability

- Global TreeSHAP for the deployed XGBoost classifier on a 1,000-molecule
  training sample.
- Linear SHAP surrogate for local contributions in the QSAR workspace.
- Fingerprint-bit-to-substructure mapping remains future work.

---

## 4. Results

### 4.1 QSAR classification — scaffold split

| Model | ROC-AUC | PR-AUC | MCC | Recall | Specificity | Brier |
|---|---:|---:|---:|---:|---:|---:|
| Dummy | 0.500 | 0.816 | 0.000 | 1.000 | 0.000 | 0.151 |
| Logistic regression | 0.909 | 0.978 | 0.532 | 0.753 | 0.911 | 0.109 |
| Random Forest | 0.936 | 0.985 | 0.582 | 0.808 | 0.894 | 0.085 |
| **XGBoost** | **0.937** | **0.985** | **0.635** | **0.826** | **0.935** | 0.092 |
| LightGBM | 0.936 | 0.985 | 0.578 | 0.784 | 0.927 | 0.088 |
| MLP | 0.899 | 0.973 | 0.514 | 0.769 | 0.862 | 0.104 |

### 4.2 QSAR regression — scaffold split

| Model | MAE | RMSE | R² | Spearman |
|---|---:|---:|---:|---:|
| Dummy | 1.124 | 1.321 | -0.000 | — |
| Ridge | 0.807 | 1.118 | 0.283 | 0.652 |
| **Random Forest** | **0.650** | **0.901** | **0.535** | **0.738** |
| XGBoost | 0.692 | 0.923 | 0.511 | 0.723 |
| LightGBM | 0.679 | 0.917 | 0.518 | 0.729 |
| MLP | 0.700 | 0.967 | 0.464 | 0.724 |

### 4.3 Random-split optimism

Random-split regression R² reaches 0.725 for Random Forest and 0.700 for
XGBoost, versus 0.535 and 0.511 on the scaffold split. The gap confirms that
random splits overstate generalization. The scaffold split is reported as the
primary estimate.

### 4.4 External drug holdout

| Drug | Observed pIC50 | Random Forest prediction |
|---|---:|---:|
| Mobocertinib | 10.65 | 7.38 |
| Afatinib | 8.86 | 8.60 |
| Lapatinib | 7.87 | 7.67 |
| Gefitinib | 7.69 | 7.64 |
| Osimertinib | 7.60 | 7.60 |
| Erlotinib | 7.58 | 8.27 |

Mobocertinib is strongly under-predicted. This is a useful failure mode: a
high-activity molecule beyond the training response range is not recovered by
ligand-based extrapolation. The external set has six molecules; these numbers are
descriptive, not a precise prospective estimate.

### 4.5 ADMET endpoints

| Endpoint | Task | Test metric |
|---|---|---:|
| AqSolDB solubility | Regression | RMSE 1.007 · R² 0.813 |
| Caco-2 permeability | Regression | RMSE 0.425 · R² 0.716 |
| CYP3A4 inhibition | Classification | ROC-AUC 0.899 · MCC 0.635 |
| hERG inhibition | Classification | ROC-AUC 0.773 · MCC 0.560 |
| Ames mutagenicity | Classification | ROC-AUC 0.910 · MCC 0.659 |

The hERG model is the weakest and smallest; its test set contains 131 molecules.
It should be read as a flag, not a safety assessment.

### 4.6 Deployed QSAR models

| Model | ONNX size | Python parity |
|---|---:|---|
| XGBoost classifier | 342 KB | max |Δ| 2.4e-7 |
| LightGBM regressor | 677 KB | max |Δ| 0.027 pIC50 |
| Random Forest regressor | 74 MB | max |Δ| 2.3e-6 — not deployed |

The tree models run through ONNX Runtime Web in the browser. The linear baseline
remains as a fallback and as an interpretable surrogate for local explanations.

### 4.7 Uncertainty and explanations

- QSAR conformal regression quantile: 1.41 pIC50 (90% coverage target, 633
  calibration molecules).
- QSAR conformal classification quantile: 0.751 (90% target, 474 calibration
  molecules).
- TreeSHAP base value: 1.65 log-odds on a 1,000-molecule sample.
- Top TreeSHAP descriptors: cLogP, TPSA, fraction Csp3, Labute ASA, molecular
  weight.
- Top TreeSHAP bits: 1452, 1367, 1588. Bit-to-substructure mapping is pending.

---

## 5. Discussion

The project demonstrates that a carefully documented ligand-based pipeline can
produce useful prioritization signals while making its limits visible. The most
important scientific findings are:

1. Random splits overstate regression performance.
2. hERG is data-limited and should not be presented as a precise safety model.
3. XGBoost is the best scaffold classifier; Random Forest is the best scaffold
   regressor but its ONNX artifact is too large for browser deployment.
4. Mobocertinib is a clear external failure mode for ligand-based extrapolation.
5. Conformal intervals are wide, which is the honest consequence of scaffold
   generalization.

---

## 6. Limitations

- Ligand-based models do not see the protein, ATP concentration, binding mode or
  covalent mechanism.
- ChEMBL assay heterogeneity is not fully controlled.
- The external set has six drugs; the ADMET endpoints have heterogeneous labels
  and sources.
- hERG and Caco-2 test sets are small.
- TreeSHAP is global only; local TreeSHAP and bit-to-substructure mapping are
  future work.
- The ranking composite is a prioritization aid, not a decision.
- Research use only; not a medical device, clinical tool or regulatory
  submission.

---

## 7. Reproducibility

```bash
# Web application
pnpm install
pnpm check
pnpm dev

# S1 audit
cd research
uv sync
uv run python scripts/audit_targets.py --target CHEMBL203

# QSAR baseline + benchmark + ONNX export
uv sync --extra ml
uv run python scripts/train_qsar_baseline.py
uv run python scripts/train_qsar_benchmark.py
uv run python scripts/export_qsar_onnx.py

# ADMET endpoints
uv run python scripts/train_admet_benchmark.py

# Similarity index and chemical space
uv run python scripts/build_similarity_index.py
uv run python scripts/build_chemical_space.py
```

Artifacts and manifests are documented in `docs/reproducibility.md` and
`data/manifests/egfr_v1.json`.

---

## 8. References

- ChEMBL — https://www.ebi.ac.uk/chembl/
- Therapeutics Data Commons — https://tdcommons.ai/
- RDKit — https://www.rdkit.org/docs/
- MoleculeNet — https://moleculenet.org/
- OECD QSAR principles —
  https://www.oecd.org/chemicalsafety/risk-assessment/validationofqsarmodels.htm
- SHAP — https://shap.readthedocs.io/
- Conformal prediction — https://arxiv.org/abs/2107.00335
