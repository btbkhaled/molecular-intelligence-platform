# Research pipeline (offline)

This folder is the **offline scientific pipeline**. It is not deployed to
Vercel and is never imported by the Next.js application. It exists to make the
models reproducible:

1. retrieve and audit ChEMBL / TDC data;
2. standardize structures and build datasets;
3. train QSAR and ADMET models;
4. export ONNX artifacts and feature specifications;
5. generate benchmark JSON for the web application.

The deployed runtime is 100% TypeScript: RDKit.js for cheminformatics and ONNX
Runtime Web for inference. Keeping training here preserves the scientific
ecosystem (RDKit, scikit-learn, XGBoost, LightGBM, SHAP) without shipping a
Python server.

## Setup

```bash
cd research
uv sync              # audit only
uv sync --extra ml   # training + export
```

`uv` uses Python 3.11 or 3.12. RDKit does not currently support Python 3.14,
which is why the project pins `>=3.11,<3.13`.

## S1 target audit

The first gate is a documented audit of the EGFR candidate target
(`CHEMBL203`). It computes:

- activity records before and after filters;
- unique molecules by standardized InChIKey;
- unique Murcko scaffolds;
- pIC50 distribution and active/inactive counts;
- assay type, confidence and document-year distributions;
- the top scaffolds;
- invalid SMILES and rejected structures.

Run:

```bash
uv run python scripts/audit_targets.py --target CHEMBL203
```

Outputs:

```text
research/artifacts/audit/egfr/
├── audit.json
├── activities_strict.csv
├── molecules.csv
└── molecules.parquet
```

The GO/NO-GO criteria for EGFR are:

| Criterion | Threshold |
|---|---:|
| Unique molecules after strict filtering | ≥ 1,500 |
| Unique Murcko scaffolds | ≥ 300 |
| Biochemical single-protein assays | ≥ 70% |
| Active / inactive balance | ≥ 500 per class |
| Approved EGFR drugs for external test | ≥ 5 |

If the audit fails, the fallback target is acetylcholinesterase (`CHEMBL220`).

## TDC endpoint audit

PyTDC currently pins an older RDKit than the QSAR pipeline, so the TDC audit
runs in an isolated environment instead of the main `research/.venv`:

```bash
cd research
uv run --no-project \
  --with pytdc --with 'setuptools<81' \
  --with pandas --with pyarrow \
  python scripts/audit_tdc.py
```

This writes `research/artifacts/tdc/` and
`docs/data_cards/tdc_endpoints.md`. PyTDC also caches raw `.tab` files in
`research/data/` (gitignored). The main research environment keeps RDKit
2025.3.6 for the QSAR pipeline.

## Deployable QSAR baseline

The first model validates the full Python → TypeScript path:

```bash
uv sync --extra ml
uv run python scripts/train_qsar_baseline.py
```

It trains a logistic regression classifier and a ridge regressor on Morgan
2048 bits plus 12 RDKit descriptors, using a Murcko scaffold split. The script
writes:

```text
public/models/egfr/qsar_baseline.json          # coefficients + feature spec
public/models/egfr/training_fingerprints.bin   # applicability domain
public/data/qsar_baseline_summary.json         # benchmark summary
reports/benchmarks/qsar_baseline.json
docs/model_cards/qsar_baseline_egfr.md
```

This is a **baseline**, not the final S5 benchmark. It exists to prove that the
exported feature specification and ONNX/JSON inference path are coherent before
adding tree ensembles and graph models.

## Full QSAR benchmark v1

```bash
uv sync --extra ml
uv run python scripts/train_qsar_benchmark.py
```

Six models (Dummy, logistic/ridge, Random Forest, XGBoost, LightGBM, MLP) are
trained on random and Murcko scaffold splits, with six approved EGFR inhibitors
held out as an external case study. Outputs:

```text
reports/benchmarks/qsar_benchmark_v1.json
public/data/qsar_benchmark_summary.json
docs/model_cards/qsar_benchmark_v1.md
```

The live app uses XGBoost + LightGBM through ONNX Runtime Web. Export and
parity check:

```bash
uv run python scripts/export_qsar_onnx.py
```

The 74 MB Random Forest ONNX artifact is intentionally not deployed.

## ADMET benchmark v1

```bash
uv sync --extra ml
uv run python scripts/train_admet_benchmark.py
```

Five endpoint-specific LightGBM models are trained on official TDC splits with
InChIKey deduplication and a cross-split leakage check:

```text
public/models/admet/solubility.onnx
public/models/admet/caco2.onnx
public/models/admet/cyp3a4.onnx
public/models/admet/herg.onnx
public/models/admet/ames.onnx
public/models/admet/admet_spec.json
public/models/admet/*_fingerprints.bin
reports/benchmarks/admet_benchmark_v1.json
public/data/admet_summary.json
docs/model_cards/admet_benchmark_v1.md
```

The classifier ONNX models have their malformed `label` output removed; the
browser applies calibration and the 0.5 threshold to the `probabilities`
tensor.

## Scientific rules

- The audit is read-only with respect to ChEMBL; no structures are edited.
- Deduplication uses the parent InChIKey (largest fragment).
- The raw and parent canonical SMILES are retained.
- pIC50 is derived from ChEMBL's `pchembl_value`; units and relations are kept.
- No model is trained before the target gate is passed.
- No benchmark number is copied into the web application without an artifact.
