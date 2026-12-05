# Model card — EGFR QSAR benchmark v1

**Status:** Scientific benchmark; not yet the deployed model  
**Target:** EGFR wild type (`CHEMBL203`)  
**Dataset:** ChEMBL_37 · 6,557 molecules  
**External drugs:** 6  
**Generated:** 2026-12-05

## Classification — scaffold split

| Model | ROC-AUC | PR-AUC | MCC | Recall | Specificity | Brier |
|---|---:|---:|---:|---:|---:|---:|
| Dummy | 0.500 | 0.816 | 0.000 | 1.000 | 0.000 | 0.151 |
| LogisticRegression | 0.909 | 0.978 | 0.532 | 0.753 | 0.911 | 0.109 |
| RandomForest | 0.936 | 0.985 | 0.582 | 0.808 | 0.894 | 0.085 |
| XGBoost | 0.937 | 0.985 | 0.635 | 0.826 | 0.935 | 0.092 |
| LightGBM | 0.936 | 0.985 | 0.578 | 0.784 | 0.927 | 0.088 |
| MLP | 0.899 | 0.973 | 0.514 | 0.769 | 0.862 | 0.104 |

## Regression — scaffold split

| Model | MAE | RMSE | R² | Spearman |
|---|---:|---:|---:|---:|
| Dummy | 1.124 | 1.321 | -0.000 | — |
| Ridge | 0.807 | 1.118 | 0.283 | 0.652 |
| RandomForest | 0.650 | 0.901 | 0.535 | 0.738 |
| XGBoost | 0.692 | 0.923 | 0.511 | 0.723 |
| LightGBM | 0.679 | 0.917 | 0.518 | 0.729 |
| MLP | 0.700 | 0.967 | 0.464 | 0.724 |

## Random split — optimism check

Random-split classification ROC-AUC:

| Model | ROC-AUC | PR-AUC | MCC |
|---|---:|---:|---:|
| Dummy | 0.500 | 0.835 | 0.000 |
| LogisticRegression | 0.931 | 0.983 | 0.487 |
| RandomForest | 0.949 | 0.988 | 0.519 |
| XGBoost | 0.942 | 0.986 | 0.515 |
| LightGBM | 0.947 | 0.988 | 0.555 |
| MLP | 0.935 | 0.984 | 0.536 |

Random-split regression RMSE:

| Model | RMSE | R² |
|---|---:|---:|
| Dummy | 1.326 | -0.002 |
| Ridge | 0.866 | 0.572 |
| RandomForest | 0.694 | 0.725 |
| XGBoost | 0.726 | 0.700 |
| LightGBM | 0.700 | 0.721 |
| MLP | 0.715 | 0.708 |

## Reading the benchmark

- **Best scaffold classifier:** XGBoost (MCC 0.635, ROC-AUC 0.937).
- **Best scaffold regressor:** RandomForest (RMSE 0.901, R² 0.535).
- **Random split is optimistic**, especially for regression: the scaffold split is the primary estimate.
- **Deployed:** XGBoost classifier + LightGBM regressor via ONNX Runtime Web. ONNX sizes are 342 KB and 677 KB; Python parity is documented in `reports/benchmarks/onnx_export_spike.json`.
- **Not deployed:** Random Forest regressor. It is the best scaffold regressor, but its ONNX artifact is 74 MB, so it is not browser-friendly.

## External drug holdout

The external set contains approved EGFR inhibitors and is excluded from
all training/validation/test splits. It is a case study, not a precise
generalization estimate.

### Regression predictions (scaffold model)

| Drug | Observed pIC50 | Best-model prediction |
|---|---:|---:|
| Mobocertinib | 10.65 | 7.38 |
| Afatinib | 8.86 | 8.60 |
| Lapatinib | 7.87 | 7.67 |
| Gefitinib | 7.69 | 7.64 |
| Osimertinib | 7.60 | 7.60 |
| Erlotinib | 7.58 | 8.27 |

Mobocertinib (observed pIC50 10.65) is substantially underpredicted by
every ligand-based model. This is a useful external failure mode: a
high-activity molecule outside the training response range cannot be
recovered by extrapolating a model trained mostly below pIC50 9.

## Limitations

- Ligand-based models; no protein structure, ATP concentration or binding mode.
- ChEMBL assay heterogeneity is not fully controlled.
- External set has six approved drugs; metrics are descriptive.
- Hyperparameters are sensible defaults, not an exhaustive search.
- XGBoost + LightGBM are deployed, but TreeSHAP is not yet implemented
  for the tree model; local explanations use the linear surrogate.
- Random Forest is not deployed because its ONNX artifact is too large.
- Research use only; not a clinical or regulatory decision tool.
