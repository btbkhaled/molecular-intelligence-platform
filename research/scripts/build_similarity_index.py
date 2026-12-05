#!/usr/bin/env python3
"""Build a browser-consumable similarity index from the EGFR audit dataset.

The application uses RDKit.js for the query fingerprint and this precomputed
binary index for the library. Morgan fingerprints are packed least-significant
bit first, matching RDKit.js output. Tanimoto similarity is invariant to bit
order, so the packed representation can be compared directly.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from rdkit import Chem, RDLogger
from rdkit.Chem import Descriptors, Lipinski, rdFingerprintGenerator

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parent
AUDIT_PATH = ROOT / "artifacts" / "audit" / "egfr" / "molecules.csv"
PUBLIC_DATA = REPO / "public" / "data"
REPORTS = REPO / "reports" / "benchmarks"

RADIUS = 2
N_BITS = 2048
RDLogger.DisableLog("rdApp.*")

GENERATOR = rdFingerprintGenerator.GetMorganGenerator(radius=RADIUS, fpSize=N_BITS)


def activity_band(pchembl: float) -> str:
    if pchembl >= 6.0:
        return "active"
    if pchembl <= 5.5:
        return "inactive"
    return "intermediate"


def main() -> None:
    if not AUDIT_PATH.exists():
        raise SystemExit(
            f"Missing audit dataset: {AUDIT_PATH}. Run the S1 audit first."
        )

    df = pd.read_csv(AUDIT_PATH)
    df = df[df["canonical_smiles"].notna() & df["pchembl_median"].notna()].copy()
    df = df.sort_values(
        ["pchembl_median", "molecule_chembl_id"],
        ascending=[False, True],
    ).reset_index(drop=True)

    fingerprints: list[np.ndarray] = []
    molecules: list[dict[str, Any]] = []

    for row in df.itertuples(index=False):
        mol = Chem.MolFromSmiles(str(row.canonical_smiles))
        if mol is None:
            continue

        fingerprint = np.asarray(GENERATOR.GetFingerprintAsNumPy(mol), dtype=np.uint8)
        if fingerprint.shape[0] != N_BITS:
            continue

        fingerprints.append(fingerprint)
        molecules.append(
            {
                "id": row.molecule_chembl_id,
                "smiles": Chem.MolToSmiles(mol),
                "pIC50": round(float(row.pchembl_median), 3),
                "activityBand": activity_band(float(row.pchembl_median)),
                "scaffold": row.murcko_scaffold
                if isinstance(row.murcko_scaffold, str)
                else "",
                "mw": round(float(Descriptors.MolWt(mol)), 2),
                "clogp": round(float(Descriptors.MolLogP(mol)), 3),
                "tpsa": round(float(Descriptors.TPSA(mol)), 2),
                "hbd": int(Lipinski.NumHDonors(mol)),
                "hba": int(Lipinski.NumHAcceptors(mol)),
                "rotatable": int(Descriptors.NumRotatableBonds(mol)),
                "nMeasurements": int(row.n_measurements),
            }
        )

    if not molecules:
        raise SystemExit("No valid molecules were available for the similarity index.")

    packed = np.packbits(np.vstack(fingerprints), axis=1, bitorder="little")
    PUBLIC_DATA.mkdir(parents=True, exist_ok=True)
    REPORTS.mkdir(parents=True, exist_ok=True)

    index_payload = {
        "schema_version": 1,
        "source": "ChEMBL_37",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "count": len(molecules),
        "nBits": N_BITS,
        "radius": RADIUS,
        "fingerprints": "/data/similarity_fingerprints.bin",
        "molecules": molecules,
    }

    (PUBLIC_DATA / "similarity_index.json").write_text(
        json.dumps(index_payload, separators=(",", ":")),
        encoding="utf-8",
    )
    (PUBLIC_DATA / "similarity_fingerprints.bin").write_bytes(packed.tobytes())

    activity_counts = (
        pd.Series([molecule["activityBand"] for molecule in molecules])
        .value_counts()
        .to_dict()
    )
    summary = {
        "source": "ChEMBL_37",
        "count": len(molecules),
        "nBits": N_BITS,
        "radius": RADIUS,
        "activity_counts": activity_counts,
        "json_bytes": (PUBLIC_DATA / "similarity_index.json").stat().st_size,
        "binary_bytes": (PUBLIC_DATA / "similarity_fingerprints.bin").stat().st_size,
    }
    (REPORTS / "similarity_index.json").write_text(
        json.dumps(summary, indent=2),
        encoding="utf-8",
    )

    print("Similarity index built")
    print("=" * 56)
    print(f"Molecules: {len(molecules):,}")
    print(f"Activity bands: {activity_counts}")
    print(f"JSON: {(PUBLIC_DATA / 'similarity_index.json').stat().st_size / 1e6:.2f} MB")
    print(f"Binary: {(PUBLIC_DATA / 'similarity_fingerprints.bin').stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
