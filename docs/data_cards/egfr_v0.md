# Data card — EGFR QSAR dataset v0 (audit)

## Identity

| Field | Value |
|---|---|
| Dataset name | EGFR QSAR audit dataset |
| Version | v0 (S1 audit) |
| Source | ChEMBL |
| ChEMBL release | ChEMBL_37 (2026-05-01) |
| Target | Epidermal growth factor receptor, wild type (`CHEMBL203`) |
| Endpoint | IC50 → pIC50 |
| Retrieval date | 4 December 2026 |
| License | ChEMBL data: CC BY-SA 4.0 |
| Artifact | `research/artifacts/audit/egfr/` |

## Composition

| Metric | Value |
|---|---:|
| Raw activity records | 19,378 |
| Records after filters | 8,496 |
| Unique molecules (parent InChIKey) | 6,557 |
| Unique Murcko scaffolds | 2,432 |
| Unique assays | 807 |
| Unique documents | 643 |
| Invalid SMILES | 9 |
| pIC50 median | 7.14 |
| pIC50 range | 4.00–11.00 |

## Fields

| Field | Description |
|---|---|
| `molecule_chembl_id` | Representative ChEMBL molecule identifier |
| `canonical_smiles` | Parent (largest fragment) canonical SMILES |
| `inchi_key` | Parent InChIKey used for deduplication |
| `murcko_scaffold` | Murcko scaffold SMILES |
| `pchembl_median` | Median pIC50 across retained measurements |
| `pchembl_mean` | Mean pIC50 |
| `pchembl_std` | Standard deviation |
| `pchembl_min` / `pchembl_max` | Range |
| `pchembl_q25` / `pchembl_q75` | Interquartile range |
| `pchembl_iqr` | IQR, used to flag assay disagreement |
| `n_measurements` | Number of retained activity records |
| `first_year` / `last_year` | Document year range |
| `molecular_weight` | RDKit molecular weight |
| `heavy_atoms` | Heavy atom count |
| `num_rings` | Ring count |
| `num_aromatic_rings` | Aromatic ring count |
| `fraction_csp3` | Fraction of sp3 carbons |

## Intended use

- QSAR target selection and dataset feasibility assessment.
- Training and validation of EGFR activity models.
- Benchmarking classical ML models and, later, graph representations.

## Out-of-scope use

- Clinical or regulatory decision-making.
- Claims about efficacy, safety or mechanism.
- Direct use as a hit list without experimental validation.

## Known limitations

- ChEMBL activity records are heterogeneous; ATP concentration, construct and
  assay protocol are not consistently available.
- The dataset is dominated by a small number of kinase-inhibitor chemotypes.
- Only 1,000 molecules are inactive at the pIC50 ≤ 5.5 threshold.
- 176 molecules have an IQR > 1 log unit across measurements.
- The external test set contains six approved drugs; it is a case study, not a
  precise estimate of prospective performance.

## Preprocessing notes

- Parent structures are obtained with RDKit `FragmentParent`; raw and parent
  canonical SMILES are retained.
- Deduplication uses the parent InChIKey.
- pIC50 is taken from ChEMBL's `pchembl_value`; no manual unit conversion.
- Exact (`=`) values only; censored measurements are excluded.
- Assay confidence scores 8–9 only; single-protein format only.
- No tautomer or charge standardization is applied at this audit stage. That
  belongs to the processing module and will be versioned separately.

## Ethical and legal notes

- ChEMBL data is distributed under CC BY-SA 4.0; attribution is required.
- The dataset is a research artifact, not a medical device or clinical tool.
- Predictions derived from this dataset must be presented as hypotheses.
