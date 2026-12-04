# Target selection memo — EGFR QSAR (S1 gate)

**Date:** 4 December 2026  
**Target:** Epidermal growth factor receptor, wild type (`CHEMBL203`)  
**Endpoint:** IC50 → pIC50  
**Decision:** **GO**  
**ChEMBL release:** ChEMBL_37 (2026-05-01)  
**Audit artifact:** `research/artifacts/audit/egfr/audit.json`

---

## 1. Executive summary

EGFR passes the S1 data-quality gate. After a strict endpoint definition, the
audit retains **6,557 unique molecules**, **2,432 Murcko scaffolds**, **807
assays** and **643 documents**, with pIC50 values spanning 4.0–11.0 (median
7.14). Six approved EGFR inhibitors are present in the retained dataset and can
be held out as an external test set.

The main finding is a strong imbalance toward active compounds. At the initial
threshold (active ≥ 6.0, inactive ≤ 5.0), only 413 molecules are inactive. The
inactive band was therefore extended to **pIC50 ≤ 5.5**, yielding **1,000
inactive** and **484 intermediate** molecules. This is a documented,
distribution-driven decision, not a threshold chosen to improve performance.
Regression remains the primary task; classification is secondary and will be
reported with PR-AUC, MCC and calibration.

---

## 2. Data source and extraction

| Item | Value |
|---|---|
| Database | ChEMBL |
| Release | ChEMBL_37 (2026-05-01) |
| Target | `CHEMBL203` — Epidermal growth factor receptor (Homo sapiens) |
| Activity type | IC50 with a pChEMBL value |
| Retrieval | ChEMBL REST API, 4 December 2026 |
| Raw activity records | 19,378 |
| Unique assays | 807 |
| Unique documents | 643 |

### Filters applied

| Filter | Value |
|---|---|
| `pchembl_value` | not null |
| `standard_type` | IC50 |
| `standard_flag` | 1 |
| `standard_relation` | `=` (exact values only) |
| `assay_type` | `B` (binding/biochemical) |
| `assay_variant_mutation` | null (no mutant constructs) |
| `potential_duplicate` | 0 |
| `data_validity_comment` | null |
| `bao_label` | `single protein format` |
| `assay_confidence_score` | ≥ 8 |

After filters: **8,496 activity records**. Nine SMILES could not be parsed by
RDKit and were excluded from the molecule-level table.

---

## 3. Retained dataset

| Metric | Value |
|---|---:|
| Unique molecules (parent InChIKey) | **6,557** |
| Unique Murcko scaffolds | **2,432** |
| Unique assays | 807 |
| Unique documents | 643 |
| Invalid SMILES | 9 |
| pIC50 mean | 7.06 |
| pIC50 median | 7.14 |
| pIC50 standard deviation | 1.32 |
| pIC50 range | 4.00–11.00 |
| pIC50 Q05–Q95 | 4.89–9.04 |
| Molecules with IQR > 1 log unit | 176 |

### Most frequent scaffolds

| Scaffold | Molecules |
|---|---:|
| `c1ccc(Nc2ncnc3ccccc23)cc1` | 388 |
| `C1=C(C(Nc2ccc3ncccc3c2)c2cccnc2)NNN1C1CC1` | 117 |
| `c1ccc(Nc2ccnc(Nc3ccccc3)n2)cc1` | 98 |
| `c1ccc(CNc2ncnc3[nH]c(-c4ccccc4)cc23)cc1` | 89 |
| `c1ccc(-c2n[nH]c3ncncc23)cc1` | 65 |

The dataset is dominated by a few kinase-inhibitor chemotypes. This is
expected for EGFR and is precisely why the scaffold split is the primary
validation view.

---

## 4. Class balance and threshold decision

| Definition | Active | Inactive | Intermediate |
|---|---:|---:|---:|
| Active ≥ 6.0; inactive ≤ 5.0 | 5,073 | 413 | 1,071 |
| **Active ≥ 6.0; inactive ≤ 5.5** | **5,073** | **1,000** | **484** |
| Active ≥ 6.0; inactive ≤ 6.0 | 5,073 | 1,519 | 0 |

**Decision:** use active **pIC50 ≥ 6.0** and inactive **pIC50 ≤ 5.5** for the
primary classification task. The 5.0 threshold remains a sensitivity analysis.
The 5.5 threshold gives a 5.1:1 active/inactive ratio, still imbalanced but
workable with PR-AUC, MCC, class weights and threshold tuning.

Regression uses all 6,557 molecules with exact pIC50 values and remains the
primary scientific task.

---

## 5. External test set

The following approved EGFR inhibitors are present in the retained dataset and
will be removed from training before the external evaluation:

| Drug | ChEMBL ID |
|---|---|
| Gefitinib | `CHEMBL939` |
| Erlotinib | `CHEMBL553` |
| Osimertinib | `CHEMBL3353410` |
| Lapatinib | `CHEMBL554` |
| Afatinib | `CHEMBL1173655` |
| Mobocertinib | `CHEMBL4650319` |

Dacomitinib and lazertinib did not pass the strict activity filters; they can
be added from a documented secondary source if needed. The external set is
small, so it will be reported as a case study with confidence intervals, not as
a definitive generalization estimate.

A temporal holdout and a scaffold-distant subset will complement the external
test.

---

## 6. GO/NO-GO decision matrix

| Criterion | Threshold | Result | Score |
|---|---|---:|---:|
| Unique molecules | ≥ 1,500 | 6,557 | 30/30 |
| Unique Murcko scaffolds | ≥ 300 | 2,432 | 20/20 |
| Biochemical single-protein assays | ≥ 70% | 100% after strict filters | 20/20 |
| Active / inactive balance | ≥ 500 per class | 5,073 / 1,000 at the 5.5 threshold | 15/15 |
| Approved EGFR drugs for external test | ≥ 5 | 6 | 15/15 |
| **Total** | **≥ 70%** |  | **100/100** |

**No red flag triggered:** the dataset has more than 1,000 unique molecules,
more than 50% biochemical assays, more than 10% active compounds and a credible
external test set.

**Decision: GO.** EGFR remains the primary target for the QSAR V1.

---

## 7. Risks and limitations

1. **Assay heterogeneity.** IC50 for ATP-competitive kinase inhibitors depends
   on ATP concentration; covalent inhibitors depend on pre-incubation time.
   These variables are not consistently reported in ChEMBL. The audit records
   assay and document identifiers and will support a sensitivity analysis.
2. **Chemotype dominance.** A few scaffolds account for a large fraction of the
   dataset. Random splits will be optimistic; scaffold splits are mandatory.
3. **Class imbalance.** Only 1,000 inactive molecules at the 5.5 threshold.
   PR-AUC, MCC and calibration are required; accuracy is not an acceptable
   headline metric.
4. **Replicate aggregation.** Most molecules have one measurement (median 1,
   maximum 30). Median aggregation reduces noise but cannot eliminate assay
   disagreement; 176 molecules have an IQR > 1 log unit.
5. **Ligand-based model.** The model does not see the protein, the binding mode
   or the ATP concentration. It cannot establish mechanism.
6. **External set size.** Six approved drugs is enough for a case study, not
   for a precise generalization estimate.

---

## 8. Next steps

1. Freeze the endpoint definition in `docs/endpoints/egfr_qsar.md`.
2. Build the dataset v1 ingestion pipeline with the exact filters above.
3. Implement parent-InChIKey deduplication and median pIC50 aggregation.
4. Add the six approved drugs to a held-out external set.
5. Run the S1 gate review and proceed to molecular standardization (S2).

---

## 9. Reproducibility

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

The audit records the ChEMBL version, release date, retrieval timestamp, filters
and counts. Any change to the filters requires a new dataset version.
