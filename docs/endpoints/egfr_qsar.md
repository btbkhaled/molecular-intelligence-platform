# Endpoint definition — EGFR QSAR v1

**Status:** frozen after the S1 audit  
**Target:** Epidermal growth factor receptor, wild type (`CHEMBL203`)  
**Source:** ChEMBL_37 (2026-05-01)

## Activity definition

| Element | Definition |
|---|---|
| Measure | IC50 |
| Value | ChEMBL `pchembl_value` (−log10 IC50 in mol/L) |
| Relation | Exact (`=`) only |
| Standard flag | `1` |
| Units | ChEMBL standard units; pIC50 is unit-normalized |
| Assay type | `B` (binding/biochemical) |
| Assay format | `single protein format` |
| Assay confidence | `>= 8` |
| Variant | No mutation (`assay_variant_mutation` null) |
| Duplicates | `potential_duplicate = 0` |
| Validity | `data_validity_comment` null |
| Structure | Valid RDKit parent molecule |

## Aggregation

- Deduplicate by parent InChIKey.
- For each molecule, use the **median** pIC50 across retained measurements.
- Retain `n_measurements`, IQR, min and max.
- Flag molecules with IQR > 1 log unit for sensitivity analysis.
- Do not silently discard disagreeing measurements; document them.

## Tasks

### Regression (primary)

- Target: median pIC50.
- Dataset: all 6,557 unique molecules.
- Metrics: MAE, RMSE, R², Pearson, Spearman, interval coverage.

### Classification (secondary)

- Active: pIC50 ≥ 6.0.
- Inactive: pIC50 ≤ 5.5.
- Intermediate: 5.5 < pIC50 < 6.0, excluded from the primary classification
  benchmark.
- Counts: 5,073 active, 1,000 inactive, 484 intermediate.
- Metrics: ROC-AUC, PR-AUC, MCC, F1, sensitivity, specificity, calibration.
- Sensitivity analysis: inactive ≤ 5.0 (413 molecules) to expose the imbalance.

## Splits

| Split | Role |
|---|---|
| Random stratified 80/10/10 | Classical baseline, optimistic |
| **Murcko scaffold 80/10/10** | **Primary generalization estimate** |
| External approved-drug holdout | Case-study generalization |
| Temporal holdout | Robustness to newer chemistry |
| Scaffold-distant subset | Performance outside the training chemical space |

## External test

Hold out all retained measurements for:

- Gefitinib (`CHEMBL939`)
- Erlotinib (`CHEMBL553`)
- Osimertinib (`CHEMBL3353410`)
- Lapatinib (`CHEMBL554`)
- Afatinib (`CHEMBL1173655`)
- Mobocertinib (`CHEMBL4650319`)

The external set is small and will be reported with confidence intervals.

## Prohibited practices

- No test-set information in feature selection, scaling or hyperparameter tuning.
- No random split reported as the primary estimate.
- No accuracy as a headline metric under class imbalance.
- No prediction without applicability domain and uncertainty.
- No claim that pIC50 predictions are experimental measurements.
