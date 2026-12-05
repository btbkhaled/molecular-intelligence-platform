# V1 acceptance checklist

Status: **13 / 13 criteria evidenced**.

| # | Criterion | Evidence |
|---|---|---|
| 1 | Data ingestion from ChEMBL and local files | `research/scripts/audit_targets.py`, ChEMBL_37 dataset manifest; CSV/SDF/SMI import in `src/components/library/library-importer.tsx` |
| 2 | Invalid structures detected; standardization traceable | RDKit validation, parent-fragment selection and transformation log; `research/src/mid_research/processing/molecules.py` |
| 3 | Reproducible descriptors and fingerprints | `research/scripts/build_similarity_index.py`, `tests/unit/qsar.test.ts`, parity checks in `tests/unit/fingerprints.test.ts` |
| 4 | At least one benchmarked QSAR classifier | Six-model benchmark; XGBoost MCC 0.635; `docs/model_cards/qsar_benchmark_v1.md` |
| 5 | At least one benchmarked QSAR regressor | Six-model benchmark; Random Forest RMSE 0.901, R² 0.535; `docs/model_cards/qsar_benchmark_v1.md` |
| 6 | At least three ADMET endpoints with clean validation | Five endpoints (solubility, Caco-2, CYP3A4, hERG, Ames); `docs/model_cards/admet_benchmark_v1.md` |
| 7 | Tanimoto search and chemical-space visualization | 6,557-molecule index, UMAP projection; `public/data/similarity_index.json`, `public/data/chemical_space.json` |
| 8 | SHAP and applicability-domain analysis | TreeSHAP global; linear local surrogate; AD in QSAR and ADMET; `public/data/qsar_tree_shap.json` |
| 9 | Documented uncertainty method | Split conformal intervals/sets; `public/models/egfr/onnx/qsar_tree_spec.json`, `public/models/admet/admet_spec.json` |
| 10 | Explainable multi-criteria ranking | QSAR + ADMET + properties + confidence; weights, filters, stability, CSV/HTML export; `src/components/ranking/ranking-explorer.tsx` |
| 11 | Executable, demonstrable dashboard | 16 routes; Docker image built and tested; temporary Vercel preview verified QSAR inference |
| 12 | Tests, CI, Docker and documentation | 20 unit tests, `pnpm check`, `.github/workflows/ci.yml`, `Dockerfile`, `docs/` |
| 13 | Scientific report with methodology, results and limits | `reports/scientific_report.md` |

## Caveats

- Production Vercel deployment requires account login; a temporary preview was
  validated and can be claimed.
- TreeSHAP is global; local TreeSHAP and bit-to-substructure mapping are future
  work.
- hERG is small and should be read as a flag, not a safety assessment.
- The ranking composite is a prioritization aid, not a decision.
- Research use only.
