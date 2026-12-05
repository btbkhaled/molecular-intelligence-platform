#!/usr/bin/env python3
"""Project the EGFR chemical space to two dimensions for the browser.

UMAP is attempted first (Jaccard metric on Morgan fingerprints). If UMAP is not
available or fails, PCA is used as a deterministic fallback.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from rdkit import Chem, RDLogger
from rdkit.Chem import rdFingerprintGenerator

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parent
AUDIT_PATH = ROOT / "artifacts" / "audit" / "egfr" / "molecules.csv"
PUBLIC_DATA = REPO / "public" / "data"
REPORTS = REPO / "reports" / "benchmarks"

RADIUS = 2
N_BITS = 2048
SEED = 42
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
        raise SystemExit(f"Missing audit dataset: {AUDIT_PATH}")

    df = pd.read_csv(AUDIT_PATH)
    df = df[df["canonical_smiles"].notna() & df["pchembl_median"].notna()].copy()
    df = df.sort_values(["pchembl_median", "molecule_chembl_id"], ascending=[False, True]).reset_index(drop=True)

    fingerprints: list[np.ndarray] = []
    rows: list[dict[str, Any]] = []

    for row in df.itertuples(index=False):
        mol = Chem.MolFromSmiles(str(row.canonical_smiles))
        if mol is None:
            continue
        fingerprint = np.asarray(GENERATOR.GetFingerprintAsNumPy(mol), dtype=np.float32)
        if fingerprint.shape[0] != N_BITS:
            continue
        fingerprints.append(fingerprint)
        rows.append(
            {
                "id": row.molecule_chembl_id,
                "pIC50": round(float(row.pchembl_median), 3),
                "activityBand": activity_band(float(row.pchembl_median)),
            }
        )

    matrix = np.vstack(fingerprints)
    method = "UMAP"
    params: dict[str, Any] = {
        "n_neighbors": 30,
        "min_dist": 0.2,
        "metric": "jaccard",
        "random_state": SEED,
    }

    try:
        import umap  # type: ignore

        reducer = umap.UMAP(**params, n_jobs=1)
        coordinates = reducer.fit_transform(matrix)
    except Exception as exc:
        print(f"UMAP unavailable or failed ({exc}); falling back to PCA.")
        from sklearn.decomposition import PCA

        method = "PCA"
        params = {"n_components": 2, "random_state": SEED}
        coordinates = PCA(n_components=2, random_state=SEED).fit_transform(matrix)

    points = []
    for row, (x, y) in zip(rows, coordinates, strict=True):
        points.append(
            {
                **row,
                "x": round(float(x), 4),
                "y": round(float(y), 4),
            }
        )

    payload = {
        "schema_version": 1,
        "source": "ChEMBL_37",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "method": method,
        "params": params,
        "count": len(points),
        "points": points,
    }

    PUBLIC_DATA.mkdir(parents=True, exist_ok=True)
    REPORTS.mkdir(parents=True, exist_ok=True)
    (PUBLIC_DATA / "chemical_space.json").write_text(
        json.dumps(payload, separators=(",", ":")),
        encoding="utf-8",
    )
    (REPORTS / "chemical_space.json").write_text(
        json.dumps(
            {
                "source": "ChEMBL_37",
                "method": method,
                "params": params,
                "count": len(points),
                "bytes": (PUBLIC_DATA / "chemical_space.json").stat().st_size,
            },
            indent=2,
        ),
        encoding="utf-8",
    )

    print("Chemical space built")
    print("=" * 56)
    print(f"Method: {method} · {params}")
    print(f"Points: {len(points):,}")
    print(f"JSON: {(PUBLIC_DATA / 'chemical_space.json').stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
