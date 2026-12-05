# TDC endpoint audit

**Date:** 2026-12-05  
**Source:** Therapeutics Data Commons via PyTDC  
**Artifacts:** `research/artifacts/tdc/` (gitignored)  
**Status:** endpoint audit only; no model has been trained yet.

## Retained endpoints

| Endpoint | Dimension | Task | Molecules | Train / valid / test | Label | Duplicate SMILES | Role |
|---|---|---|---:|---:|---|---:|---|
| Solubility_AqSolDB | Absorption / solubility | regression | 9,982 | 6,988 / 998 / 1,996 | -13.17 to 2.14 (mean -2.89) | 0 | Primary |
| Caco2_Wang | Absorption / permeability | regression | 910 | 637 / 91 / 182 | -7.76 to -3.51 (mean -5.24) | 4 | Primary |
| CYP3A4_Veith | Metabolism | classification | 12,328 | 8,629 / 1,233 / 2,466 | 41.5% positive | 0 | Primary |
| hERG | Toxicity / cardiotoxicity | classification | 655 | 458 / 66 / 131 | 68.9% positive | 7 | Primary |
| Ames | Toxicity / mutagenicity | classification | 7,278 | 5,094 / 728 / 1,456 | 54.6% positive | 23 | Primary |
| BBB_Martins | Distribution / blood-brain barrier | classification | 2,030 | 1,421 / 203 / 406 | 76.4% positive | 55 | Optional |
| Clearance_Hepatocyte_AZ | Excretion / clearance | regression | 1,213 | 849 / 121 / 243 | 3.00 to 150.00 (mean 42.90) | 193 | Optional |

## Selection logic

- Prioritize endpoints with at least 1,000 molecules, except hERG, which is
  retained because cardiotoxicity is a critical ADMET liability and because the
  official TDC split is available.
- Use the official TDC train/validation/test splits to preserve comparability.
- Keep regression and classification endpoints separate; no universal ADMET
  model.
- Report the small hERG dataset as a limitation, not as a precise safety
  estimate.

## Label definitions

| Endpoint | Task | Label / units |
|---|---|---|
| Solubility_AqSolDB | regression | log mol/L |
| Caco2_Wang | regression | log Papp (cm/s) |
| CYP3A4_Veith | classification | binary (0/1) |
| hERG | classification | binary (0/1) |
| Ames | classification | binary (0/1) |
| BBB_Martins | classification | binary (0/1) |
| Clearance_Hepatocyte_AZ | regression | mL/min/kg |

## Duplicates and leakage

Duplicate SMILES counts are reported in the table above. Before training:

1. Canonicalize every structure with RDKit.
2. Check for duplicate InChIKeys across the official train/valid/test splits.
3. If a duplicate crosses splits, use a group-aware split or remove the
   overlapping records and document the decision.
4. Never report a test metric computed on a molecule seen during training.

The official TDC splits are retained for comparability, but they are not
accepted blindly: the duplicate check is a Phase 3 gate.

## Small-data note

`hERG` has only 655 molecules and 131 test molecules. It is retained because
cardiotoxicity is a critical liability, but its metrics must be reported with
confidence intervals and a clear small-data caveat.

## License note

TDC aggregates datasets from multiple sources. The license of each endpoint
must be verified on its TDC page before redistribution or commercial use. This
audit records the endpoint name and source; it does not grant a license.

## Next step

Train one baseline per endpoint with the official split, then export the model
and its feature specification for the TypeScript application.
