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
uv sync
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

## Scientific rules

- The audit is read-only with respect to ChEMBL; no structures are edited.
- Deduplication uses the parent InChIKey (largest fragment).
- The raw and parent canonical SMILES are retained.
- pIC50 is derived from ChEMBL's `pchembl_value`; units and relations are kept.
- No model is trained before the target gate is passed.
- No benchmark number is copied into the web application without an artifact.
