#!/usr/bin/env python3
"""Train and export the ADMET endpoint models.

Endpoints: AqSolDB solubility, Caco-2 permeability, CYP3A4 inhibition, hERG
inhibition and Ames mutagenicity. Official TDC splits are used, with a
deduplication/leakage pass before training.

Deployment artifacts are LightGBM ONNX models plus a shared feature/endpoint
spec consumed by the TypeScript application.
"""

from __future__ import annotations

import json
import math
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import onnx
import onnxruntime as ort
import pandas as pd
from lightgbm import LGBMClassifier, LGBMRegressor
from sklearn.dummy import DummyClassifier, DummyRegressor
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))

from train_qsar_baseline import (  # noqa: E402
    DESCRIPTOR_SPECS,
    SEED,
    applicability_domain,
    classification_metrics,
    regression_metrics,
    smiles_to_features,
)

ROOT = SCRIPT_DIR.parent
REPO = ROOT.parent
TDC_DIR = ROOT / "artifacts" / "tdc"
PUBLIC_DIR = REPO / "public" / "models" / "admet"
PUBLIC_DATA = REPO / "public" / "data"
REPORTS = REPO / "reports" / "benchmarks"
CARD_PATH = REPO / "docs" / "model_cards" / "admet_benchmark_v1.md"

ENDPOINTS = [
    {
        "key": "solubility",
        "name": "AqSolDB solubility",
        "file": "solubility_aqsoldb.parquet",
        "task": "regression",
        "dimension": "Absorption",
        "units": "log mol/L",
    },
    {
        "key": "caco2",
        "name": "Caco-2 permeability",
        "file": "caco2_wang.parquet",
        "task": "regression",
        "dimension": "Absorption",
        "units": "log Papp (cm/s)",
    },
    {
        "key": "cyp3a4",
        "name": "CYP3A4 inhibition",
        "file": "cyp3a4_veith.parquet",
        "task": "classification",
        "dimension": "Metabolism",
        "units": "binary",
    },
    {
        "key": "herg",
        "name": "hERG inhibition",
        "file": "herg.parquet",
        "task": "classification",
        "dimension": "Toxicity",
        "units": "binary",
    },
    {
        "key": "ames",
        "name": "Ames mutagenicity",
        "file": "ames.parquet",
        "task": "classification",
        "dimension": "Toxicity",
        "units": "binary",
    },
]


def prepare_endpoint(config: dict[str, Any]) -> tuple[pd.DataFrame, np.ndarray, np.ndarray]:
    path = TDC_DIR / config["file"]
    if not path.exists():
        raise SystemExit(f"Missing TDC endpoint: {path}. Run scripts/audit_tdc.py first.")

    df = pd.read_parquet(path)
    df["Y"] = pd.to_numeric(df["Y"], errors="coerce")
    df = df[df["Y"].notna()].copy()

    records: list[dict[str, Any]] = []
    for row in df.itertuples(index=False):
        from rdkit import Chem, RDLogger

        RDLogger.DisableLog("rdApp.*")
        mol = Chem.MolFromSmiles(str(row.Drug))
        if mol is None:
            continue
        records.append(
            {
                "inchi_key": Chem.MolToInchiKey(mol),
                "canonical_smiles": Chem.MolToSmiles(mol),
                "Y": float(row.Y),
                "split": str(row.split),
            }
        )

    raw = pd.DataFrame(records)
    if raw.empty:
        raise SystemExit(f"No valid structures for {config['key']}")

    grouped: list[pd.DataFrame] = []
    for split_name in ("train", "validation", "test"):
        subset = raw[raw["split"] == split_name]
        if subset.empty:
            continue
        if config["task"] == "regression":
            aggregated = (
                subset.groupby("inchi_key")
                .agg(
                    canonical_smiles=("canonical_smiles", "first"),
                    Y=("Y", "median"),
                    n_records=("Y", "size"),
                )
                .reset_index()
            )
        else:
            aggregated = (
                subset.groupby("inchi_key")
                .agg(
                    canonical_smiles=("canonical_smiles", "first"),
                    Y=("Y", "mean"),
                    n_records=("Y", "size"),
                )
                .reset_index()
            )
            aggregated["Y"] = (aggregated["Y"] >= 0.5).astype(int)
        aggregated["split"] = split_name
        grouped.append(aggregated)

    clean = pd.concat(grouped, ignore_index=True)
    test_keys = set(clean.loc[clean["split"] == "test", "inchi_key"])
    val_keys = set(clean.loc[clean["split"] == "validation", "inchi_key"])

    clean = clean[
        ~(
            clean["split"].isin(["train", "validation"])
            & clean["inchi_key"].isin(test_keys)
        )
    ]
    clean = clean[
        ~(
            (clean["split"] == "train")
            & clean["inchi_key"].isin(val_keys)
        )
    ]

    morgan_rows: list[np.ndarray] = []
    descriptor_rows: list[np.ndarray] = []
    keep: list[int] = []
    for index, row in clean.iterrows():
        features = smiles_to_features(row["canonical_smiles"])
        if features is None:
            continue
        morgan, descriptors = features
        morgan_rows.append(morgan)
        descriptor_rows.append(descriptors)
        keep.append(int(index))

    clean = clean.loc[keep].reset_index(drop=True)
    morgan = np.vstack(morgan_rows)
    descriptors = np.vstack(descriptor_rows)
    return clean, morgan, descriptors


def fit_and_export_endpoint(
    config: dict[str, Any],
    df: pd.DataFrame,
    morgan: np.ndarray,
    descriptors: np.ndarray,
) -> dict[str, Any]:
    train = df["split"].eq("train").to_numpy()
    val = df["split"].eq("validation").to_numpy()
    test = df["split"].eq("test").to_numpy()

    scaler = StandardScaler().fit(descriptors[train])
    X = np.hstack([morgan, scaler.transform(descriptors)])
    y = df["Y"].to_numpy()

    if config["task"] == "classification":
        y = y.astype(int)
        model = LGBMClassifier(
            n_estimators=200 if train.sum() < 1000 else 300,
            learning_rate=0.05,
            num_leaves=15 if train.sum() < 1000 else 31,
            min_child_samples=10,
            subsample=0.8,
            colsample_bytree=0.8,
            class_weight="balanced",
            n_jobs=-1,
            random_state=SEED,
            verbosity=-1,
        )
        dummy = DummyClassifier(strategy="prior")
    else:
        model = LGBMRegressor(
            n_estimators=200 if train.sum() < 1000 else 300,
            learning_rate=0.05,
            num_leaves=15 if train.sum() < 1000 else 31,
            min_child_samples=10,
            subsample=0.8,
            colsample_bytree=0.8,
            n_jobs=-1,
            random_state=SEED,
            verbosity=-1,
        )
        dummy = DummyRegressor(strategy="mean")

    model.fit(X[train], y[train])
    dummy.fit(X[train], y[train])

    if config["task"] == "classification":
        val_prob = model.predict_proba(X[val])[:, 1]
        test_prob = model.predict_proba(X[test])[:, 1]

        if np.ptp(val_prob) < 1e-9:
            calibrator = None
            val_cal = val_prob
            test_cal = test_prob
        else:
            calibrator = LogisticRegression(max_iter=1000)
            calibrator.fit(val_prob.reshape(-1, 1), y[val])
            val_cal = calibrator.predict_proba(val_prob.reshape(-1, 1))[:, 1]
            test_cal = calibrator.predict_proba(test_prob.reshape(-1, 1))[:, 1]

        threshold = 0.5
        metrics = classification_metrics(y[test], test_cal, threshold=threshold)
        dummy_metrics = classification_metrics(
            y[test],
            dummy.predict_proba(X[test])[:, 1],
            threshold=threshold,
        )
        calibration_payload = (
            {
                "a": float(calibrator.coef_[0][0]),
                "b": float(calibrator.intercept_[0]),
            }
            if calibrator is not None
            else {"a": 1.0, "b": 0.0}
        )

        true_probability = np.where(y[val] == 1, val_cal, 1.0 - val_cal)
        conformal_scores = 1.0 - true_probability
        conformal_q = float(
            np.quantile(
                conformal_scores,
                min(1.0, np.ceil((len(conformal_scores) + 1) * 0.9) / len(conformal_scores)),
                method="higher",
            )
        )
        conformal = {
            "method": "split_conformal_probability",
            "coverage": 0.9,
            "alpha": 0.1,
            "q": conformal_q,
            "n_calibration": int(len(conformal_scores)),
        }
    else:
        test_pred = model.predict(X[test])
        metrics = regression_metrics(y[test], test_pred)
        dummy_metrics = regression_metrics(y[test], dummy.predict(X[test]))
        calibration_payload = None

        validation_pred = model.predict(X[val])
        conformal_scores = np.abs(y[val] - validation_pred)
        conformal_q = float(
            np.quantile(
                conformal_scores,
                min(1.0, np.ceil((len(conformal_scores) + 1) * 0.9) / len(conformal_scores)),
                method="higher",
            )
        )
        conformal = {
            "method": "split_conformal_absolute_error",
            "coverage": 0.9,
            "alpha": 0.1,
            "q": conformal_q,
            "n_calibration": int(len(conformal_scores)),
            "unit": config["units"],
        }

    onnx_path = PUBLIC_DIR / f"{config['key']}.onnx"
    from onnxmltools import convert_lightgbm
    from onnxmltools.convert.common.data_types import FloatTensorType

    onnx_model = convert_lightgbm(
        model,
        initial_types=[("input", FloatTensorType([None, X.shape[1]]))],
        target_opset=15,
        zipmap=False if config["task"] == "classification" else True,
    )
    onnx_path.write_bytes(onnx_model.SerializeToString())
    onnx.checker.check_model(onnx.load(onnx_path))

    if config["task"] == "classification":
        # The LightGBM converter emits a malformed `label` output for small
        # datasets. It is not needed: the app applies calibration and threshold
        # to `probabilities`. Removing it also avoids ORT Web shape failures.
        parsed = onnx.load(onnx_path)
        kept_outputs = [
            output for output in parsed.graph.output if output.name != "label"
        ]
        if len(kept_outputs) != len(parsed.graph.output):
            del parsed.graph.output[:]
            parsed.graph.output.extend(kept_outputs)
            onnx.save(parsed, onnx_path)
            onnx.checker.check_model(onnx.load(onnx_path))

    session = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    onnx_outputs = session.run(
        None,
        {session.get_inputs()[0].name: X[test].astype(np.float32)},
    )
    output_names = [output.name for output in session.get_outputs()]
    parity: dict[str, Any] = {"output_names": output_names}
    if config["task"] == "classification":
        probability_index = next(
            (
                index
                for index, name in enumerate(output_names)
                if "prob" in name.lower()
            ),
            len(onnx_outputs) - 1,
        )
        probabilities = np.asarray(onnx_outputs[probability_index])
        if probabilities.ndim == 1:
            onnx_probability = probabilities
        elif probabilities.shape[1] == 1:
            onnx_probability = probabilities[:, 0]
        else:
            onnx_probability = probabilities[:, 1]
        reference = model.predict_proba(X[test])[:, 1]
        parity["max_abs_diff_raw_probability"] = float(
            np.max(np.abs(onnx_probability - reference))
        )
    else:
        prediction = np.asarray(onnx_outputs[0]).reshape(-1)
        reference = model.predict(X[test])
        parity["max_abs_diff"] = float(np.max(np.abs(prediction - reference)))

    # Applicability domain: a 1,000-molecule sample of the training set.
    rng = np.random.default_rng(SEED)
    train_indices = np.flatnonzero(train)
    sample_size = min(1000, len(train_indices))
    sample_indices = rng.choice(train_indices, size=sample_size, replace=False)
    ad_morgan = morgan[sample_indices]
    ad = applicability_domain(ad_morgan, sample_size=min(500, sample_size))
    fingerprint_path = PUBLIC_DIR / f"{config['key']}_fingerprints.bin"
    fingerprint_path.write_bytes(
        np.packbits(ad_morgan, axis=1, bitorder="little").tobytes()
    )

    return {
        **config,
        "onnx": f"/models/admet/{config['key']}.onnx",
        "onnx_bytes": onnx_path.stat().st_size,
        "scaler": {
            "mean": scaler.mean_.tolist(),
            "scale": scaler.scale_.tolist(),
        },
        "calibration": calibration_payload,
        "decision_threshold": 0.5 if config["task"] == "classification" else None,
        "conformal": conformal,
        "metrics": metrics,
        "dummy_metrics": dummy_metrics,
        "training": {
            "n_train": int(train.sum()),
            "n_val": int(val.sum()),
            "n_test": int(test.sum()),
            "n_raw_rows": int(len(df)),
        },
        "applicability_domain": {
            **ad,
            "training_fingerprints": f"/models/admet/{config['key']}_fingerprints.bin",
            "count": int(sample_size),
            "n_bits": 2048,
        },
        "onnx_parity": parity,
    }


def main() -> None:
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_DATA.mkdir(parents=True, exist_ok=True)
    REPORTS.mkdir(parents=True, exist_ok=True)
    CARD_PATH.parent.mkdir(parents=True, exist_ok=True)

    endpoint_results: list[dict[str, Any]] = []

    for config in ENDPOINTS:
        print(f"ADMET · {config['name']}")
        df, morgan, descriptors = prepare_endpoint(config)
        print(
            f"  clean rows={len(df):,} · splits="
            f"{df['split'].value_counts().to_dict()}"
        )
        result = fit_and_export_endpoint(config, df, morgan, descriptors)
        endpoint_results.append(result)

    spec = {
        "schema_version": 1,
        "source": "Therapeutics Data Commons",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "features": {
            "morgan": {"radius": 2, "nBits": 2048, "bitOrder": "lsb"},
            "descriptors": [
                {
                    "key": descriptor["key"],
                    "label": descriptor["label"],
                    "unit": descriptor["unit"],
                    "digits": descriptor["digits"],
                }
                for descriptor in DESCRIPTOR_SPECS
            ],
        },
        "endpoints": endpoint_results,
    }

    spec = sanitize(spec)
    spec_path = PUBLIC_DIR / "admet_spec.json"
    spec_path.write_text(json.dumps(spec, indent=2, allow_nan=False), encoding="utf-8")
    (REPORTS / "admet_benchmark_v1.json").write_text(
        json.dumps(spec, indent=2, allow_nan=False), encoding="utf-8"
    )
    (PUBLIC_DATA / "admet_summary.json").write_text(
        json.dumps(
            sanitize(
                {
                    "generated_at": spec["generated_at"],
                    "source": spec["source"],
                    "endpoints": [
                        {
                            key: result[key]
                            for key in (
                                "key",
                                "name",
                                "task",
                                "dimension",
                                "units",
                                "onnx_bytes",
                                "metrics",
                                "dummy_metrics",
                                "training",
                                "applicability_domain",
                                "decision_threshold",
                            )
                        }
                        for result in endpoint_results
                    ],
                }
            ),
            indent=2,
            allow_nan=False,
        ),
        encoding="utf-8",
    )

    write_model_card(endpoint_results, spec_path)
    print("\nADMET benchmark complete")
    for result in endpoint_results:
        print(
            f"  {result['key']:12s} {result['task']:14s} "
            f"train={result['training']['n_train']:,} test={result['training']['n_test']:,} "
            f"onnx={result['onnx_bytes'] / 1e6:.2f} MB"
        )


def sanitize(value: Any) -> Any:
    if isinstance(value, float) and not math.isfinite(value):
        return None
    if isinstance(value, dict):
        return {key: sanitize(item) for key, item in value.items()}
    if isinstance(value, list):
        return [sanitize(item) for item in value]
    return value


def write_model_card(results: list[dict[str, Any]], spec_path: Path) -> None:
    lines = [
        "# Model card — ADMET benchmark v1",
        "",
        "**Status:** Live endpoint models exported to ONNX  ",
        f"**Generated:** {datetime.now(timezone.utc).date().isoformat()}  ",
        f"**Spec:** `{spec_path.relative_to(REPO)}`",
        "",
        "| Endpoint | Task | Train / test | Primary test metric | ONNX |",
        "|---|---|---:|---|---:|",
    ]

    for result in results:
        metrics = result["metrics"]
        if result["task"] == "classification":
            primary = f"ROC-AUC {metrics['roc_auc']:.3f} · MCC {metrics['mcc']:.3f}"
        else:
            primary = f"RMSE {metrics['rmse']:.3f} · R² {metrics['r2']:.3f}"
        lines.append(
            f"| {result['name']} | {result['task']} | "
            f"{result['training']['n_train']:,} / {result['training']['n_test']:,} | "
            f"{primary} | {result['onnx_bytes'] / 1e6:.2f} MB |"
        )

    lines += [
        "",
        "## Validation protocol",
        "",
        "- Official TDC train/validation/test splits are used.",
        "- Structures are canonicalized with RDKit and deduplicated by InChIKey "
        "within each split.",
        "- Cross-split duplicates are removed from train/validation to prevent "
        "test leakage; the test split is preserved.",
        "- Descriptor scalers are fitted on the training split only.",
        "- Classification probabilities are calibrated on validation; the "
        "decision threshold is 0.5.",
        "- The test split is never used for tuning or calibration.",
        "",
        "## Endpoints and limitations",
        "",
        "- **AqSolDB** — aqueous solubility regression; large dataset.",
        "- **Caco-2** — permeability regression; small test set (182).",
        "- **CYP3A4** — inhibition classification; 41.5% positive before cleaning.",
        "- **hERG** — cardiotoxicity classification; only 655 molecules and 131 "
        "test molecules. Metrics must be read with confidence intervals and a "
        "small-data caveat.",
        "- **Ames** — mutagenicity classification; 54.6% positive before cleaning.",
        "",
        "ADMET predictions are not safety evidence and do not replace "
        "experimental or regulatory evaluation.",
    ]
    CARD_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
