# Model card — EGFR QSAR baseline

**Version:** 0.1.0-baseline  
**Status:** Baseline, not the final QSAR benchmark  
**Target:** EGFR wild type (`CHEMBL203`)  
**Endpoint:** pIC50  
**Dataset:** ChEMBL_37, 6,557 unique molecules after the S1 audit  
**Training date:** 2026-12-04

## Intended use

Research use only. Prioritize molecules for further computational or
experimental investigation. Not a clinical or regulatory decision tool.

## Model

- **Classification:** logistic regression on Morgan 2048 bits + 12 RDKit
  descriptors, `class_weight="balanced"`, Platt calibration on the validation
  split.
- **Regression:** ridge regression on the same features; alpha selected on the
  validation split.
- **Primary split:** Murcko scaffold, 80/10/10.
- **Random split:** reported as an optimistic comparison.

## Measured performance (scaffold test set)

| Task | Metric | Value |
|---|---|---:|
| Classification | ROC-AUC | 0.909 |
| Classification | PR-AUC | 0.978 |
| Classification | Decision threshold | 0.825 |
| Classification | MCC | 0.533 |
| Classification | Specificity | 0.911 |
| Classification | Brier | 0.101 |
| Classification | ECE | 0.085 |
| Regression | MAE (pIC50) | 0.723 |
| Regression | RMSE (pIC50) | 0.978 |
| Regression | R² | 0.451 |
| Regression | Spearman | 0.706 |

Classification prevalence in the test set: 81.6%.
Classification counts at the decision threshold: {'tn': 112, 'fp': 11, 'fn': 135, 'tp': 412}.
The decision threshold is selected on the validation split by maximizing
specificity subject to sensitivity ≥ 70%, then applied unchanged to the test
split. Specificity at that threshold is 91.1% and recall
is 75.3%. Use the calibrated probability together with the
applicability domain rather than a hard threshold alone.

## Applicability domain

Maximum Morgan Tanimoto similarity to the classification training set. The
in-domain threshold is the 5th percentile of the training-set nearest-neighbour
similarity (0.579); the out-of-domain threshold is
the 1st percentile (0.333).

## Global explanation (linear SHAP)

The expected calibrated probability on the training distribution is
0.896. Mean absolute SHAP values across the training set:

| Descriptor | Mean absolute SHAP |
|---|---:|
| H-bond acceptors | 0.851 |
| cLogP | 0.384 |
| Fraction Csp3 | 0.365 |
| Aromatic rings | 0.277 |
| Heteroatoms | 0.265 |
| Heavy atoms | 0.255 |

Top Morgan bits: bit 1367 (0.692), bit 489 (0.500), bit 1088 (0.489), bit 699 (0.437), bit 228 (0.419), bit 790 (0.417).

Bit-to-substructure mapping and TreeSHAP for tree ensembles are scheduled for
S9.

## Limitations

- Ligand-based model; no protein structure, ATP concentration or binding mode.
- Assay heterogeneity is not fully controlled.
- Baseline linear models; tree ensembles and graph models are future work.
- Calibration is fitted on a single validation split; uncertainty should be
  interpreted with the applicability domain.
- The model is not a substitute for experimental validation.
