# Reproducibility

## Environment

| Component | Version |
|---|---|
| Node.js | 26.x |
| pnpm | 12.x |
| Next.js | 16.5 |
| React | 19.3 |
| TypeScript | 5.9 |
| Python (research) | 3.11 |
| RDKit (research) | 2025.03.6 |
| ChEMBL | ChEMBL_37 (2026-05-01) |

## Application

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
pnpm dev
```

The RDKit WASM binary is copied from `node_modules` by `postinstall`. If it is
missing:

```bash
pnpm copy:wasm
```

## S1 audit

```bash
cd research
uv sync
uv run python scripts/audit_targets.py --target CHEMBL203
```

Artifacts:

```text
research/artifacts/audit/egfr/
├── audit.json
├── activities_strict.csv
├── molecules.csv
└── molecules.parquet
```

The audit records the ChEMBL release, retrieval timestamp, filters and counts.
Changing a filter requires a new dataset version.

## QSAR baseline

```bash
cd research
uv sync --extra ml
uv run python scripts/train_qsar_baseline.py
```

Artifacts:

```text
public/models/egfr/qsar_baseline.json
public/models/egfr/training_fingerprints.bin
public/data/qsar_baseline_summary.json
reports/benchmarks/qsar_baseline.json
docs/model_cards/qsar_baseline_egfr.md
```

The training script is deterministic for the frozen dataset and seed. The
descriptor scalers are fitted on the training split only. The applicability
domain is computed from the classification training fingerprints, because the
classifier drives the deployed activity call.

## QSAR benchmark v1

```bash
cd research
uv sync --extra ml
uv run python scripts/train_qsar_benchmark.py
```

Artifacts:

```text
reports/benchmarks/qsar_benchmark_v1.json
public/data/qsar_benchmark_summary.json
docs/model_cards/qsar_benchmark_v1.md
```

The benchmark covers Dummy, logistic/ridge, Random Forest, XGBoost, LightGBM
and MLP on random and Murcko scaffold splits, plus a six-drug external holdout.

## ONNX deployment export

```bash
cd research
uv sync --extra ml
uv run python scripts/export_qsar_onnx.py
```

Artifacts:

```text
public/models/egfr/onnx/xgboost_classifier.onnx
public/models/egfr/onnx/lightgbm_regressor.onnx
public/models/egfr/onnx/qsar_tree_spec.json
public/models/egfr/onnx/tree_training_fingerprints.bin
public/data/qsar_tree_shap.json
reports/benchmarks/onnx_export_spike.json
```

The XGBoost classifier is 342 KB (max |Δ| 2.4e-7 vs Python). The LightGBM
regressor is 677 KB (max |Δ| 0.027 pIC50). The tree spec includes split
conformal calibration quantiles for the pIC50 interval and the classification
set. Global TreeSHAP is computed on a 1,000-molecule training sample. Random
Forest is exported for evidence but is 74 MB and therefore not browser-deployed.

## ADMET benchmark v1

```bash
cd research
uv sync --extra ml
uv run python scripts/train_admet_benchmark.py
```

Artifacts:

```text
public/models/admet/*.onnx
public/models/admet/admet_spec.json
public/models/admet/*_fingerprints.bin
reports/benchmarks/admet_benchmark_v1.json
public/data/admet_summary.json
docs/model_cards/admet_benchmark_v1.md
```

Five endpoints are trained on official TDC splits after InChIKey deduplication
and cross-split leakage checks. The classifier ONNX graphs have the malformed
`label` output removed; probabilities are calibrated in the browser.

## Model experiments (planned)

Every model run will record:

- dataset version and SHA256;
- split method, seed and fold assignments;
- feature specification and scaling parameters;
- model family, hyperparameters and training duration;
- validation metrics, calibration and applicability-domain thresholds;
- ONNX export parity results;
- environment lockfile and hardware.

## Rules

- Never tune on the test set.
- Fit preprocessing on training data only.
- Version datasets, feature specs and model artifacts.
- A benchmark number in the UI must link to an artifact.
- Reproduce the audit before trusting a dataset count.
