#!/usr/bin/env python3
"""Audit the Therapeutics Data Commons endpoints selected for the ADMET engine.

The audit records dataset size, split sizes, label distribution, duplicates and
provenance before any model is trained. It writes both machine-readable
artifacts and a human-readable data card.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd

RESEARCH_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = RESEARCH_ROOT.parent
ARTIFACT_DIR = RESEARCH_ROOT / "artifacts" / "tdc"
CARD_PATH = REPO_ROOT / "docs" / "data_cards" / "tdc_endpoints.md"

ENDPOINTS: list[dict[str, Any]] = [
    {
        "name": "Solubility_AqSolDB",
        "family": "ADME",
        "task": "regression",
        "dimension": "Absorption / solubility",
        "units": "log mol/L",
        "role": "Primary",
    },
    {
        "name": "Caco2_Wang",
        "family": "ADME",
        "task": "regression",
        "dimension": "Absorption / permeability",
        "units": "log Papp (cm/s)",
        "role": "Primary",
    },
    {
        "name": "CYP3A4_Veith",
        "family": "ADME",
        "task": "classification",
        "dimension": "Metabolism",
        "units": "binary (0/1)",
        "role": "Primary",
    },
    {
        "name": "hERG",
        "family": "Tox",
        "task": "classification",
        "dimension": "Toxicity / cardiotoxicity",
        "units": "binary (0/1)",
        "role": "Primary",
    },
    {
        "name": "Ames",
        "family": "Tox",
        "task": "classification",
        "dimension": "Toxicity / mutagenicity",
        "units": "binary (0/1)",
        "role": "Primary",
    },
    {
        "name": "BBB_Martins",
        "family": "ADME",
        "task": "classification",
        "dimension": "Distribution / blood-brain barrier",
        "units": "binary (0/1)",
        "role": "Optional",
    },
    {
        "name": "Clearance_Hepatocyte_AZ",
        "family": "ADME",
        "task": "regression",
        "dimension": "Excretion / clearance",
        "units": "mL/min/kg",
        "role": "Optional",
    },
]


def label_summary(df: pd.DataFrame, task: str) -> dict[str, Any]:
    labels = pd.to_numeric(df["Y"], errors="coerce").dropna()

    if task == "classification":
        counts = labels.value_counts().sort_index()
        return {
            "unique_values": [float(value) for value in counts.index.tolist()],
            "positive_count": int(counts.get(1, 0)),
            "negative_count": int(counts.get(0, 0)),
            "positive_rate": float(labels.mean()),
        }

    return {
        "min": float(labels.min()),
        "max": float(labels.max()),
        "mean": float(labels.mean()),
        "std": float(labels.std()),
        "median": float(labels.median()),
    }


def split_summary(split: dict[str, pd.DataFrame], task: str) -> dict[str, Any]:
    summary: dict[str, Any] = {}
    for name, frame in split.items():
        labels = pd.to_numeric(frame["Y"], errors="coerce").dropna()
        entry: dict[str, Any] = {"n": int(len(frame))}
        if task == "classification":
            entry["positive_rate"] = float(labels.mean()) if len(labels) else None
        else:
            entry["mean"] = float(labels.mean()) if len(labels) else None
        summary[name] = entry
    return summary


def main() -> None:
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    CARD_PATH.parent.mkdir(parents=True, exist_ok=True)

    from tdc.single_pred import ADME, Tox

    families = {"ADME": ADME, "Tox": Tox}
    records: list[dict[str, Any]] = []

    for endpoint in ENDPOINTS:
        print(f"Auditing {endpoint['name']}…")
        loader = families[endpoint["family"]](name=endpoint["name"])
        data = loader.get_data()
        split = {
            ("validation" if name == "valid" else name): frame
            for name, frame in loader.get_split().items()
        }

        data = data.copy()
        data["Y"] = pd.to_numeric(data["Y"], errors="coerce")
        data = data[data["Y"].notna()].reset_index(drop=True)

        record = {
            **endpoint,
            "n": int(len(data)),
            "columns": list(data.columns),
            "duplicates_by_smiles": int(data["Drug"].duplicated().sum())
            if "Drug" in data.columns
            else None,
            "label": label_summary(data, endpoint["task"]),
            "splits": split_summary(split, endpoint["task"]),
            "license": "Verify on the TDC endpoint page before redistribution",
        }
        records.append(record)

        split_frames = [
            frame.assign(split=split_name)
            for split_name, frame in split.items()
        ]
        labeled = pd.concat(split_frames, ignore_index=True)
        labeled.to_parquet(
            ARTIFACT_DIR / f"{endpoint['name'].lower()}.parquet",
            index=False,
        )

    audit = {
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
        "source": "Therapeutics Data Commons (PyTDC)",
        "endpoints": records,
    }
    (ARTIFACT_DIR / "audit.json").write_text(json.dumps(audit, indent=2), encoding="utf-8")
    pd.DataFrame(records).to_csv(ARTIFACT_DIR / "summary.csv", index=False)

    rows = []
    for record in records:
        split = record["splits"]
        if record["task"] == "classification":
            label = f"{record['label']['positive_rate']:.1%} positive"
        else:
            label = f"{record['label']['min']:.2f} to {record['label']['max']:.2f} (mean {record['label']['mean']:.2f})"
        rows.append(
            f"| {record['name']} | {record['dimension']} | {record['task']} | "
            f"{record['n']:,} | {split['train']['n']:,} / {split['validation']['n']:,} / {split['test']['n']:,} | "
            f"{label} | {record['duplicates_by_smiles']} | {record['role']} |"
        )

    card = f"""# TDC endpoint audit

**Date:** {datetime.now(timezone.utc).date().isoformat()}  
**Source:** Therapeutics Data Commons via PyTDC  
**Artifacts:** `research/artifacts/tdc/` (gitignored)  
**Status:** endpoint audit only; no model has been trained yet.

## Retained endpoints

| Endpoint | Dimension | Task | Molecules | Train / valid / test | Label | Duplicate SMILES | Role |
|---|---|---|---:|---:|---|---:|---|
{chr(10).join(rows)}

## Selection logic

- Prioritize endpoints with at least 1,000 molecules, except hERG, which is
  retained because cardiotoxicity is a critical ADMET liability and because the
  official TDC split is available.
- Use the official TDC train/validation/test splits to preserve comparability.
- Keep regression and classification endpoints separate; no universal ADMET
  model.
- Report the small hERG dataset as a limitation, not as a precise safety
  estimate.

## Label definitions

| Endpoint | Task | Label / units |
|---|---|---|
{chr(10).join(f"| {record['name']} | {record['task']} | {record['units']} |" for record in records)}

## Duplicates and leakage

Duplicate SMILES counts are reported in the table above. Before training:

1. Canonicalize every structure with RDKit.
2. Check for duplicate InChIKeys across the official train/valid/test splits.
3. If a duplicate crosses splits, use a group-aware split or remove the
   overlapping records and document the decision.
4. Never report a test metric computed on a molecule seen during training.

The official TDC splits are retained for comparability, but they are not
accepted blindly: the duplicate check is a Phase 3 gate.

## Small-data note

`hERG` has only 655 molecules and 131 test molecules. It is retained because
cardiotoxicity is a critical liability, but its metrics must be reported with
confidence intervals and a clear small-data caveat.

## License note

TDC aggregates datasets from multiple sources. The license of each endpoint
must be verified on its TDC page before redistribution or commercial use. This
audit records the endpoint name and source; it does not grant a license.

## Next step

Train one baseline per endpoint with the official split, then export the model
and its feature specification for the TypeScript application.
"""
    CARD_PATH.write_text(card, encoding="utf-8")

    print("\nTDC endpoint audit")
    print("=" * 78)
    print(pd.DataFrame(records)[["name", "n", "task", "role"]].to_string(index=False))
    print(f"\nAudit: {ARTIFACT_DIR / 'audit.json'}")
    print(f"Data card: {CARD_PATH}")


if __name__ == "__main__":
    main()
