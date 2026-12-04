# Data dictionary

## Activity table

| Field | Type | Description |
|---|---|---|
| `activity_id` | string | ChEMBL activity identifier |
| `molecule_chembl_id` | string | ChEMBL molecule identifier |
| `canonical_smiles` | string | Canonical SMILES from ChEMBL |
| `standard_type` | string | Standardized activity type (IC50) |
| `standard_relation` | string | `=`, `>`, `<`, etc. |
| `standard_value` | float | Standardized value |
| `standard_units` | string | Standardized unit |
| `pchembl_value` | float | −log10(activity in mol/L) |
| `assay_chembl_id` | string | Assay identifier |
| `assay_type` | string | `B`, `F`, `A`, `T` |
| `bao_label` | string | Assay format label |
| `assay_variant_mutation` | string | Mutation annotation, if any |
| `confidence_score` | int | ChEMBL target-assignment confidence |
| `document_chembl_id` | string | Source document |
| `document_year` | int | Publication year |
| `potential_duplicate` | int | ChEMBL duplicate flag |
| `data_validity_comment` | string | ChEMBL validity annotation |

## Molecule-level table

| Field | Type | Description |
|---|---|---|
| `molecule_chembl_id` | string | Representative molecule identifier |
| `canonical_smiles` | string | Parent (largest fragment) canonical SMILES |
| `inchi_key` | string | Parent InChIKey used for deduplication |
| `murcko_scaffold` | string | Murcko scaffold SMILES |
| `pchembl_median` | float | Median pIC50 across retained measurements |
| `pchembl_mean` | float | Mean pIC50 |
| `pchembl_std` | float | Standard deviation |
| `pchembl_min` / `pchembl_max` | float | Range |
| `pchembl_q25` / `pchembl_q75` | float | Interquartile range |
| `pchembl_iqr` | float | IQR, used to flag disagreement |
| `n_measurements` | int | Number of retained activity records |
| `first_year` / `last_year` | int | Document year range |
| `molecular_weight` | float | RDKit molecular weight |
| `heavy_atoms` | int | Heavy atom count |
| `num_rings` | int | Ring count |
| `num_aromatic_rings` | int | Aromatic ring count |
| `fraction_csp3` | float | Fraction of sp3 carbons |

## Label definition

- Regression target: `pchembl_median`.
- Classification active: `pchembl_median >= 6.0`.
- Classification inactive: `pchembl_median <= 5.5`.
- Intermediate: `5.5 < pchembl_median < 6.0`, excluded from the primary
  classification benchmark.
