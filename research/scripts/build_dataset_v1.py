#!/usr/bin/env python3
"""Freeze the EGFR dataset v1 and write a reproducibility manifest.

The manifest records provenance, filters, counts, hashes and the split state.
The full benchmark split file is frozen in Phase 2; the baseline split is
already documented in the QSAR model artifact.
"""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parent
AUDIT_DIR = ROOT / "artifacts" / "audit" / "egfr"
AUDIT_PATH = AUDIT_DIR / "molecules.csv"
AUDIT_JSON = AUDIT_DIR / "audit.json"
OUTPUT_DIR = ROOT / "artifacts" / "datasets"
MANIFEST_PATH = REPO / "data" / "manifests" / "egfr_v1.json"
MODEL_JSON = REPO / "public" / "models" / "egfr" / "qsar_baseline.json"


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> None:
    if not AUDIT_PATH.exists():
        raise SystemExit(
            f"Missing audit dataset: {AUDIT_PATH}. Run scripts/audit_targets.py first."
        )

    df = pd.read_csv(AUDIT_PATH)
    required = {"molecule_chembl_id", "canonical_smiles", "inchi_key", "pchembl_median"}
    missing = required - set(df.columns)
    if missing:
        raise SystemExit(f"Missing columns in audit dataset: {sorted(missing)}")

    df = df[df["canonical_smiles"].notna() & df["pchembl_median"].notna()].copy()
    df["pchembl_median"] = pd.to_numeric(df["pchembl_median"], errors="coerce")
    df = df[df["pchembl_median"].notna()].copy()

    df["activity_band"] = "intermediate"
    df.loc[df["pchembl_median"] >= 6.0, "activity_band"] = "active"
    df.loc[df["pchembl_median"] <= 5.5, "activity_band"] = "inactive"
    df["scaffold_group"] = df["murcko_scaffold"].fillna("").astype(str)
    df.loc[df["scaffold_group"].eq(""), "scaffold_group"] = [
        f"acyclic_{index}" for index in df.index[df["scaffold_group"].eq("")]
    ]

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)

    output_path = OUTPUT_DIR / "egfr_v1.parquet"
    df.to_parquet(output_path, index=False)

    audit_summary: dict[str, Any] = {}
    if AUDIT_JSON.exists():
        audit_summary = json.loads(AUDIT_JSON.read_text(encoding="utf-8"))

    baseline_split: dict[str, Any] | None = None
    if MODEL_JSON.exists():
        model = json.loads(MODEL_JSON.read_text(encoding="utf-8"))
        split = model.get("classification", {}).get("metrics", {}).get("scaffold", {}).get("split")
        if split:
            baseline_split = {
                "method": "Murcko scaffold",
                "seed": model.get("model", {}).get("seed"),
                "scope": "classification subset (active >= 6.0, inactive <= 5.5)",
                **split,
            }

    manifest = {
        "dataset": "egfr_qsar_v1",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source": {
            "database": "ChEMBL",
            "version": audit_summary.get("chembl", {}).get("version", "ChEMBL_37"),
            "release_date": audit_summary.get("chembl", {}).get("release_date"),
            "retrieved_at": audit_summary.get("retrieved_at"),
            "target": "CHEMBL203",
            "target_name": "Epidermal growth factor receptor",
            "endpoint": "IC50 -> pIC50",
        },
        "counts": {
            "rows": int(len(df)),
            "unique_inchi_keys": int(df["inchi_key"].nunique()),
            "scaffold_groups": int(df["scaffold_group"].nunique()),
            "activity_bands": df["activity_band"].value_counts().to_dict(),
            "pchembl_median": float(df["pchembl_median"].median()),
            "pchembl_min": float(df["pchembl_median"].min()),
            "pchembl_max": float(df["pchembl_median"].max()),
        },
        "filters": audit_summary.get("filters", {}),
        "artifact": {
            "path": str(output_path.relative_to(REPO)),
            "sha256": sha256(output_path),
            "bytes": output_path.stat().st_size,
        },
        "source_artifact": {
            "path": str(AUDIT_PATH.relative_to(REPO)),
            "sha256": sha256(AUDIT_PATH),
        },
        "splits": {
            "baseline": baseline_split,
            "full_benchmark": (
                "Frozen in Phase 2 as a molecule-level split file; the baseline "
                "split above documents the current QSAR artifact."
            ),
        },
        "license": "ChEMBL data: CC BY-SA 4.0",
        "notes": [
            "Parent InChIKey deduplication performed in the S1 audit.",
            "pIC50 values are medians across retained measurements.",
            "Activity bands: active >= 6.0, inactive <= 5.5, intermediate between.",
            "No tautomer or charge standardization in this dataset version.",
        ],
    }

    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    print("Dataset v1 frozen")
    print("=" * 56)
    print(f"Rows: {len(df):,}")
    print(f"Scaffold groups: {df['scaffold_group'].nunique():,}")
    print(f"Activity bands: {manifest['counts']['activity_bands']}")
    print(f"Artifact: {output_path}")
    print(f"Manifest: {MANIFEST_PATH}")


if __name__ == "__main__":
    main()
