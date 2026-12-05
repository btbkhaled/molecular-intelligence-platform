# Model card — ADMET benchmark v1

**Status:** Live endpoint models exported to ONNX  
**Generated:** 2026-12-05  
**Spec:** `public/models/admet/admet_spec.json`

| Endpoint | Task | Train / test | Primary test metric | ONNX |
|---|---|---:|---|---:|
| AqSolDB solubility | regression | 6,986 / 1,996 | RMSE 1.007 · R² 0.813 | 0.69 MB |
| Caco-2 permeability | regression | 625 / 182 | RMSE 0.425 · R² 0.716 | 0.22 MB |
| CYP3A4 inhibition | classification | 8,628 / 2,466 | ROC-AUC 0.899 · MCC 0.635 | 0.69 MB |
| hERG inhibition | classification | 447 / 131 | ROC-AUC 0.773 · MCC 0.560 | 0.22 MB |
| Ames mutagenicity | classification | 5,070 / 1,453 | ROC-AUC 0.910 · MCC 0.659 | 0.69 MB |

## Validation protocol

- Official TDC train/validation/test splits are used.
- Structures are canonicalized with RDKit and deduplicated by InChIKey within each split.
- Cross-split duplicates are removed from train/validation to prevent test leakage; the test split is preserved.
- Descriptor scalers are fitted on the training split only.
- Classification probabilities are calibrated on validation; the decision threshold is 0.5.
- The test split is never used for tuning or calibration.

## Endpoints and limitations

- **AqSolDB** — aqueous solubility regression; large dataset.
- **Caco-2** — permeability regression; small test set (182).
- **CYP3A4** — inhibition classification; 41.5% positive before cleaning.
- **hERG** — cardiotoxicity classification; only 655 molecules and 131 test molecules. Metrics must be read with confidence intervals and a small-data caveat.
- **Ames** — mutagenicity classification; 54.6% positive before cleaning.

ADMET predictions are not safety evidence and do not replace experimental or regulatory evaluation.
