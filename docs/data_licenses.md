# Data licenses and attribution

This project uses public scientific data. The code license does not override
the license of the underlying data.

| Source | Use | License / terms | Attribution |
|---|---|---|---|
| **ChEMBL** | QSAR target data | CC BY-SA 4.0 | EMBL-EBI / ChEMBL |
| **Therapeutics Data Commons** | ADMET benchmarks | Endpoint-specific; verify before training | TDC / Harvard |
| **MoleculeNet** | Optional ML benchmarks | Dataset-specific; verify | MoleculeNet authors |
| **PubChem** | Complementary structures | Public data; verify terms | NCBI / PubChem |
| **RDKit / RDKit.js** | Cheminformatics | BSD-3-Clause | RDKit contributors |
| **Code in this repository** | Application and research pipeline | MIT | Molecular Intelligence Platform contributors |

## Rules

1. Do not redistribute a derived dataset without carrying its source license.
2. Record the ChEMBL release and TDC endpoint versions in the dataset manifest.
3. Include attribution in reports generated from the platform.
4. Keep `docs/data_cards/` up to date before any model is trained.
5. Verify the license of each TDC endpoint before shipping a trained model.

## ChEMBL

ChEMBL data is distributed under the Creative Commons Attribution-ShareAlike
4.0 International license. Attribution must be preserved in derivative datasets
and reports. The platform does not claim ownership of ChEMBL data.

## TDC

TDC aggregates datasets from multiple sources. Licenses vary by endpoint.
Endpoints must be audited individually for license, size, label definition and
split availability before inclusion in the ADMET engine.

## Code

The repository code is released under the MIT license. The RDKit WASM binary is
distributed under its own BSD-3-Clause license.
