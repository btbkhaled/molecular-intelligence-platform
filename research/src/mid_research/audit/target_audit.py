"""Reproducible ChEMBL target audit for QSAR target selection.

The goal is not to train a model. It is to answer a narrower question: after a
strict, documented endpoint definition, is there enough high-quality chemical
data to justify a QSAR project for this target?
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from mid_research.ingestion.chembl import fetch_activities, fetch_assays, get_status
from mid_research.processing.molecules import analyze_smiles


def _safe_quantile(series: pd.Series, q: float) -> float | None:
    if series.empty:
        return None
    value = series.quantile(q)
    return None if pd.isna(value) else float(value)


def _normalise_flags(df: pd.DataFrame) -> pd.DataFrame:
    for column in ("standard_flag", "potential_duplicate"):
        if column in df.columns:
            df[column] = pd.to_numeric(df[column], errors="coerce")

    for column in ("pchembl_value", "standard_value", "document_year"):
        if column in df.columns:
            df[column] = pd.to_numeric(df[column], errors="coerce")

    for column in ("assay_variant_mutation", "data_validity_comment"):
        if column in df.columns:
            df[column] = df[column].replace("", np.nan)

    return df


def _molecule_level_table(strict: pd.DataFrame) -> tuple[pd.DataFrame, int]:
    records: list[dict[str, Any]] = []
    invalid = 0

    for row in strict.itertuples(index=False):
        info = analyze_smiles(getattr(row, "canonical_smiles", None))
        if not info.get("valid"):
            invalid += 1
            continue

        records.append(
            {
                "molecule_chembl_id": getattr(row, "molecule_chembl_id", None),
                "activity_id": getattr(row, "activity_id", None),
                "pchembl_value": float(getattr(row, "pchembl_value")),
                "document_year": getattr(row, "document_year", None),
                **info,
            }
        )

    if not records:
        return pd.DataFrame(), invalid

    raw = pd.DataFrame(records)

    aggregated = (
        raw.groupby("inchi_key", dropna=False)
        .agg(
            molecule_chembl_id=("molecule_chembl_id", "first"),
            canonical_smiles=("canonical_smiles", "first"),
            murcko_scaffold=("murcko_scaffold", "first"),
            molecular_weight=("molecular_weight", "first"),
            heavy_atoms=("heavy_atoms", "first"),
            num_rings=("num_rings", "first"),
            num_aromatic_rings=("num_aromatic_rings", "first"),
            fraction_csp3=("fraction_csp3", "first"),
            pchembl_median=("pchembl_value", "median"),
            pchembl_mean=("pchembl_value", "mean"),
            pchembl_std=("pchembl_value", "std"),
            pchembl_min=("pchembl_value", "min"),
            pchembl_max=("pchembl_value", "max"),
            n_measurements=("pchembl_value", "size"),
            first_year=("document_year", "min"),
            last_year=("document_year", "max"),
        )
        .reset_index()
    )

    quantiles = (
        raw.groupby("inchi_key")["pchembl_value"]
        .quantile([0.25, 0.75])
        .unstack()
        .rename(columns={0.25: "pchembl_q25", 0.75: "pchembl_q75"})
        .reset_index()
    )

    aggregated = aggregated.merge(quantiles, on="inchi_key", how="left")
    aggregated["pchembl_iqr"] = aggregated["pchembl_q75"] - aggregated["pchembl_q25"]
    aggregated = aggregated.sort_values("pchembl_median", ascending=False).reset_index(drop=True)

    return aggregated, invalid


def run_audit(
    target_chembl_id: str,
    target_name: str,
    *,
    standard_type: str = "IC50",
    output_dir: str | Path = "research/artifacts/audit",
) -> dict[str, Any]:
    """Run the complete audit and write reproducible artifacts."""
    output_path = Path(output_dir)
    output_path.mkdir(parents=True, exist_ok=True)

    status = get_status()
    activities = fetch_activities(target_chembl_id, standard_type=standard_type)
    assays = fetch_assays(target_chembl_id)

    activities_df = _normalise_flags(pd.DataFrame(activities))
    assays_df = pd.DataFrame(assays)

    if not assays_df.empty:
        assay_columns = [
            column
            for column in ("assay_chembl_id", "confidence_score")
            if column in assays_df.columns
        ]
        activities_df = activities_df.merge(
            assays_df[assay_columns],
            on="assay_chembl_id",
            how="left",
        )

    if "confidence_score" in activities_df.columns:
        activities_df["confidence_score"] = pd.to_numeric(
            activities_df["confidence_score"], errors="coerce"
        )

    base_mask = (
        activities_df["pchembl_value"].notna()
        & (activities_df["standard_type"] == standard_type)
        & (activities_df["standard_flag"] == 1)
        & (activities_df["standard_relation"] == "=")
        & (activities_df["assay_type"] == "B")
        & (activities_df["assay_variant_mutation"].isna())
        & (activities_df["potential_duplicate"] == 0)
        & (activities_df["data_validity_comment"].isna())
    )

    if "bao_label" in activities_df.columns:
        base_mask &= activities_df["bao_label"].eq("single protein format")

    base = activities_df.loc[base_mask].copy()

    if "confidence_score" in base.columns:
        strict = base.loc[base["confidence_score"] >= 8].copy()
    else:
        strict = base.copy()

    molecules, invalid_smiles = _molecule_level_table(strict)

    pchembl = molecules["pchembl_median"] if not molecules.empty else pd.Series(dtype=float)

    if not molecules.empty and "murcko_scaffold" in molecules.columns:
        scaffold_series = molecules["murcko_scaffold"].fillna("")
        scaffold_counts = scaffold_series[scaffold_series.ne("")].value_counts().head(15)
        unique_scaffolds = int(scaffold_series[scaffold_series.ne("")].nunique())
    else:
        scaffold_counts = pd.Series(dtype=int)
        unique_scaffolds = 0

    active = int((pchembl >= 6.0).sum())
    inactive = int((pchembl <= 5.0).sum())
    intermediate = int(((pchembl > 5.0) & (pchembl < 6.0)).sum())

    summary: dict[str, Any] = {
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
        "chembl": {
            "version": status.get("chembl_db_version"),
            "release_date": status.get("chembl_release_date"),
            "status": status.get("status"),
        },
        "target": {
            "chembl_id": target_chembl_id,
            "name": target_name,
            "standard_type": standard_type,
        },
        "counts": {
            "total_activity_records": int(len(activities_df)),
            "base_after_activity_filters": int(len(base)),
            "strict_after_confidence_and_assay_format": int(len(strict)),
            "unique_molecules": int(len(molecules)),
            "unique_scaffolds": unique_scaffolds,
            "unique_assays": int(strict["assay_chembl_id"].nunique())
            if "assay_chembl_id" in strict.columns
            else None,
            "unique_documents": int(strict["document_chembl_id"].nunique())
            if "document_chembl_id" in strict.columns
            else None,
            "invalid_smiles": int(invalid_smiles),
        },
        "pchembl": {
            "mean": float(pchembl.mean()) if not pchembl.empty else None,
            "median": float(pchembl.median()) if not pchembl.empty else None,
            "std": float(pchembl.std()) if len(pchembl) > 1 else None,
            "min": float(pchembl.min()) if not pchembl.empty else None,
            "q05": _safe_quantile(pchembl, 0.05),
            "q25": _safe_quantile(pchembl, 0.25),
            "q75": _safe_quantile(pchembl, 0.75),
            "q95": _safe_quantile(pchembl, 0.95),
            "max": float(pchembl.max()) if not pchembl.empty else None,
        },
        "classification": {
            "active_pchembl_ge_6": active,
            "inactive_pchembl_le_5": inactive,
            "intermediate_5_to_6": intermediate,
            "active_fraction": round(active / len(molecules), 4) if len(molecules) else None,
        },
        "assay_type_counts": activities_df["assay_type"].value_counts().to_dict()
        if "assay_type" in activities_df.columns
        else {},
        "bao_label_counts": activities_df["bao_label"].value_counts().to_dict()
        if "bao_label" in activities_df.columns
        else {},
        "standard_relation_counts": activities_df["standard_relation"].value_counts().to_dict()
        if "standard_relation" in activities_df.columns
        else {},
        "confidence_score_counts": base["confidence_score"]
        .value_counts(dropna=False)
        .sort_index()
        .to_dict()
        if "confidence_score" in base.columns
        else {},
        "year_counts": strict["document_year"].value_counts().sort_index().to_dict()
        if "document_year" in strict.columns
        else {},
        "top_scaffolds": [
            {"scaffold": str(scaffold), "count": int(count)}
            for scaffold, count in scaffold_counts.items()
        ],
        "filters": {
            "pchembl_value": "not null",
            "standard_type": standard_type,
            "standard_flag": 1,
            "standard_relation": "=",
            "assay_type": "B",
            "assay_variant_mutation": "null",
            "potential_duplicate": 0,
            "data_validity_comment": "null",
            "bao_label": "single protein format",
            "assay_confidence_score": ">= 8",
        },
    }

    with (output_path / "audit.json").open("w", encoding="utf-8") as handle:
        json.dump(summary, handle, indent=2, default=str)

    if not molecules.empty:
        molecules.to_csv(output_path / "molecules.csv", index=False)
        molecules.to_parquet(output_path / "molecules.parquet", index=False)

    strict.to_csv(output_path / "activities_strict.csv", index=False)

    return summary


def print_summary(summary: dict[str, Any]) -> None:
    counts = summary["counts"]
    pchembl = summary["pchembl"]
    classification = summary["classification"]

    print("\nMolecular Intelligence Platform — target audit")
    print("=" * 56)
    print(f"ChEMBL: {summary['chembl']['version']} ({summary['chembl']['release_date']})")
    print(f"Target: {summary['target']['name']} · {summary['target']['chembl_id']}")
    print(f"Endpoint: {summary['target']['standard_type']}")
    print("-" * 56)
    print(f"Activity records:              {counts['total_activity_records']:,}")
    print(f"After activity filters:        {counts['base_after_activity_filters']:,}")
    print(f"After strict assay filters:    {counts['strict_after_confidence_and_assay_format']:,}")
    print(f"Unique molecules (InChIKey):   {counts['unique_molecules']:,}")
    print(f"Unique Murcko scaffolds:       {counts['unique_scaffolds']:,}")
    print(f"Invalid SMILES:                {counts['invalid_smiles']:,}")
    print("-" * 56)
    print(
        "pIC50 median:                  "
        f"{pchembl['median']:.2f}" if pchembl["median"] is not None else "pIC50 median: n/a"
    )
    print(f"Active (pIC50 ≥ 6):            {classification['active_pchembl_ge_6']:,}")
    print(f"Inactive (pIC50 ≤ 5):          {classification['inactive_pchembl_le_5']:,}")
    print(f"Intermediate:                  {classification['intermediate_5_to_6']:,}")
    print("=" * 56)
    print("Artifacts written to research/artifacts/audit/\n")
