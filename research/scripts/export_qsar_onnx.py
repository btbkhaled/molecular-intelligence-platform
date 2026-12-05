#!/usr/bin/env python3
"""ONNX export spike for the QSAR deployment candidates.

This is a feasibility check, not an app integration. It answers three questions:
1. Can XGBoost / LightGBM / Random Forest be exported to ONNX?
2. Does ONNX inference match the Python model?
3. Is the artifact small enough for browser delivery?
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import numpy as np
import onnx
import onnxruntime as ort
import pandas as pd
from lightgbm import LGBMClassifier, LGBMRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))

from train_qsar_baseline import (  # noqa: E402
    ACTIVE_THRESHOLD,
    DESCRIPTOR_SPECS,
    INACTIVE_THRESHOLD,
    applicability_domain,
    best_screening_threshold,
    build_matrix,
    classification_metrics,
    regression_metrics,
)
from train_qsar_benchmark import EXTERNAL_DRUGS, SEED, grouped_three_way_split  # noqa: E402

ROOT = SCRIPT_DIR.parent
REPO = ROOT.parent
AUDIT_PATH = ROOT / "artifacts" / "audit" / "egfr" / "molecules.csv"
EXPORT_DIR = REPO / "public" / "models" / "egfr" / "onnx"
PUBLIC_DATA = REPO / "public" / "data"
REPORT_PATH = REPO / "reports" / "benchmarks" / "onnx_export_spike.json"


def export_xgboost(model: Any, n_features: int, path: Path) -> dict[str, Any]:
    from onnxmltools import convert_xgboost
    from onnxmltools.convert.common.data_types import FloatTensorType

    onnx_model = convert_xgboost(
        model,
        initial_types=[("input", FloatTensorType([None, n_features]))],
        target_opset=15,
    )
    path.write_bytes(onnx_model.SerializeToString())
    return {"path": str(path.relative_to(REPO)), "bytes": path.stat().st_size}


def export_lightgbm(model: Any, n_features: int, path: Path) -> dict[str, Any]:
    from onnxmltools import convert_lightgbm
    from onnxmltools.convert.common.data_types import FloatTensorType

    onnx_model = convert_lightgbm(
        model,
        initial_types=[("input", FloatTensorType([None, n_features]))],
        target_opset=15,
    )
    path.write_bytes(onnx_model.SerializeToString())
    return {"path": str(path.relative_to(REPO)), "bytes": path.stat().st_size}


def export_sklearn(model: Any, n_features: int, path: Path) -> dict[str, Any]:
    from skl2onnx import convert_sklearn
    from skl2onnx.common.data_types import FloatTensorType

    onnx_model = convert_sklearn(
        model,
        initial_types=[("input", FloatTensorType([None, n_features]))],
        target_opset=15,
    )
    path.write_bytes(onnx_model.SerializeToString())
    return {"path": str(path.relative_to(REPO)), "bytes": path.stat().st_size}


def compare(session: ort.InferenceSession, X: np.ndarray, reference: np.ndarray) -> dict[str, Any]:
    input_name = session.get_inputs()[0].name
    outputs = session.run(None, {input_name: X.astype(np.float32)})
    output_meta = session.get_outputs()

    probability_index = None
    for index, meta in enumerate(output_meta):
        if "prob" in meta.name.lower() or "variable" in meta.name.lower():
            probability_index = index
            break
    if probability_index is None:
        probability_index = len(outputs) - 1

    prediction = outputs[probability_index]
    if prediction.ndim == 2 and prediction.shape[1] == 2:
        prediction = prediction[:, 1]
    prediction = np.asarray(prediction).reshape(-1)

    difference = np.abs(prediction - reference)
    return {
        "max_abs_diff": float(np.max(difference)),
        "mean_abs_diff": float(np.mean(difference)),
        "onnx_output_names": [meta.name for meta in output_meta],
        "prediction_head": prediction[:5].tolist(),
        "reference_head": reference[:5].tolist(),
    }


def main() -> None:
    if not AUDIT_PATH.exists():
        raise SystemExit(f"Missing audit dataset: {AUDIT_PATH}")

    df = pd.read_csv(AUDIT_PATH)
    df = df[df["canonical_smiles"].notna() & df["pchembl_median"].notna()].copy()
    morgan, descriptors, keep = build_matrix(df)
    df = df.iloc[keep].reset_index(drop=True)
    pchembl = df["pchembl_median"].to_numpy(dtype=float)
    groups = np.asarray(
        [
            scaffold if isinstance(scaffold, str) and scaffold else f"acyclic_{index}"
            for index, scaffold in enumerate(df["murcko_scaffold"].fillna(""))
        ]
    )

    external_mask = df["molecule_chembl_id"].isin(EXTERNAL_DRUGS).to_numpy()
    internal_idx = np.flatnonzero(~external_mask)
    internal_morgan = morgan[internal_idx]
    internal_descriptors = descriptors[internal_idx]
    internal_pchembl = pchembl[internal_idx]
    internal_groups = groups[internal_idx]

    active = internal_pchembl >= ACTIVE_THRESHOLD
    inactive = internal_pchembl <= INACTIVE_THRESHOLD
    cls_keep = active | inactive
    cls_morgan = internal_morgan[cls_keep]
    cls_desc = internal_descriptors[cls_keep]
    cls_y = active[cls_keep].astype(int)
    cls_groups = internal_groups[cls_keep]

    train_rel, val_rel, test_rel = grouped_three_way_split(cls_groups, seed=SEED)
    scaler_cls = StandardScaler().fit(cls_desc[train_rel])
    X_cls_train = np.hstack([cls_morgan[train_rel], scaler_cls.transform(cls_desc[train_rel])])
    X_cls_val = np.hstack([cls_morgan[val_rel], scaler_cls.transform(cls_desc[val_rel])])
    X_cls_test = np.hstack([cls_morgan[test_rel], scaler_cls.transform(cls_desc[test_rel])])

    classifier = XGBClassifier(
        n_estimators=300,
        max_depth=6,
        learning_rate=0.05,
        subsample=0.8,
        colsample_bytree=0.8,
        eval_metric="logloss",
        n_jobs=-1,
        random_state=SEED,
    )
    classifier.fit(X_cls_train, cls_y[train_rel])
    reference_cls = classifier.predict_proba(X_cls_test)[:, 1]

    val_prob = classifier.predict_proba(X_cls_val)[:, 1]
    calibrator = LogisticRegression(max_iter=1000).fit(
        val_prob.reshape(-1, 1), cls_y[val_rel]
    )
    val_calibrated = calibrator.predict_proba(val_prob.reshape(-1, 1))[:, 1]
    decision_threshold, validation_sensitivity, validation_specificity = (
        best_screening_threshold(cls_y[val_rel], val_calibrated)
    )
    test_calibrated = calibrator.predict_proba(reference_cls.reshape(-1, 1))[:, 1]
    classification_test_metrics = classification_metrics(
        cls_y[test_rel], test_calibrated, threshold=decision_threshold
    )
    classification_test_metrics["decision_threshold"] = float(decision_threshold)
    classification_test_metrics["validation_sensitivity"] = float(validation_sensitivity)
    classification_test_metrics["validation_specificity"] = float(validation_specificity)

    classification_true_probability = np.where(
        cls_y[val_rel] == 1, val_calibrated, 1.0 - val_calibrated
    )
    classification_scores = 1.0 - classification_true_probability
    classification_q = float(
        np.quantile(
            classification_scores,
            min(1.0, np.ceil((len(classification_scores) + 1) * 0.9) / len(classification_scores)),
            method="higher",
        )
    )

    lightgbm_classifier = LGBMClassifier(
        n_estimators=300,
        learning_rate=0.05,
        num_leaves=31,
        subsample=0.8,
        colsample_bytree=0.8,
        class_weight="balanced",
        n_jobs=-1,
        random_state=SEED,
        verbosity=-1,
    )
    lightgbm_classifier.fit(X_cls_train, cls_y[train_rel])
    reference_lgbm_cls = lightgbm_classifier.predict_proba(X_cls_test)[:, 1]

    reg_train, reg_val, reg_test = grouped_three_way_split(internal_groups, seed=SEED)
    scaler_reg = StandardScaler().fit(internal_descriptors[reg_train])
    X_reg_train = np.hstack([internal_morgan[reg_train], scaler_reg.transform(internal_descriptors[reg_train])])
    X_reg_val = np.hstack([internal_morgan[reg_val], scaler_reg.transform(internal_descriptors[reg_val])])
    X_reg_test = np.hstack([internal_morgan[reg_test], scaler_reg.transform(internal_descriptors[reg_test])])

    regressor = RandomForestRegressor(n_estimators=300, n_jobs=-1, random_state=SEED)
    regressor.fit(X_reg_train, internal_pchembl[reg_train])
    reference_reg = regressor.predict(X_reg_test)

    lightgbm_regressor = LGBMRegressor(
        n_estimators=300,
        learning_rate=0.05,
        num_leaves=31,
        subsample=0.8,
        colsample_bytree=0.8,
        n_jobs=-1,
        random_state=SEED,
        verbosity=-1,
    )
    lightgbm_regressor.fit(X_reg_train, internal_pchembl[reg_train])
    reference_lgbm_reg = lightgbm_regressor.predict(X_reg_test)
    regression_test_metrics = regression_metrics(
        internal_pchembl[reg_test], reference_lgbm_reg
    )

    regression_validation_pred = lightgbm_regressor.predict(X_reg_val)
    regression_scores = np.abs(
        internal_pchembl[reg_val] - regression_validation_pred
    )
    regression_q = float(
        np.quantile(
            regression_scores,
            min(1.0, np.ceil((len(regression_scores) + 1) * 0.9) / len(regression_scores)),
            method="higher",
        )
    )

    EXPORT_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_DATA.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)

    report: dict[str, Any] = {"generated_at": pd.Timestamp.now(tz="UTC").isoformat()}

    try:
        import shap

        rng = np.random.default_rng(SEED)
        sample_size = min(1000, len(X_cls_train))
        sample_indices = rng.choice(len(X_cls_train), size=sample_size, replace=False)
        explainer = shap.TreeExplainer(classifier)
        shap_values = explainer.shap_values(X_cls_train[sample_indices])
        if isinstance(shap_values, list):
            shap_values = shap_values[0]
        shap_values = np.asarray(shap_values)
        if shap_values.ndim == 3:
            shap_values = shap_values[:, :, 1]
        mean_abs = np.mean(np.abs(shap_values), axis=0)

        descriptor_importance = sorted(
            [
                {
                    "key": descriptor["key"],
                    "label": descriptor["label"],
                    "mean_abs_shap": float(mean_abs[2048 + index]),
                }
                for index, descriptor in enumerate(DESCRIPTOR_SPECS)
            ],
            key=lambda item: item["mean_abs_shap"],
            reverse=True,
        )
        bit_importance = sorted(
            [
                {
                    "bit": int(index),
                    "mean_abs_shap": float(mean_abs[index]),
                }
                for index in range(2048)
            ],
            key=lambda item: item["mean_abs_shap"],
            reverse=True,
        )[:20]

        expected_value = explainer.expected_value
        if isinstance(expected_value, (list, np.ndarray)):
            expected_value = float(np.ravel(expected_value)[0])
        else:
            expected_value = float(expected_value)

        shap_payload = {
            "model": "XGBoost classifier",
            "method": "TreeSHAP",
            "n_samples": int(sample_size),
            "base_value_log_odds": expected_value,
            "descriptors": descriptor_importance,
            "morgan_bits": bit_importance,
        }
        shap_path = PUBLIC_DATA / "qsar_tree_shap.json"
        shap_path.write_text(json.dumps(shap_payload, indent=2), encoding="utf-8")
        report["tree_shap"] = {
            "status": "ok",
            "path": str(shap_path.relative_to(REPO)),
            "n_samples": int(sample_size),
        }
    except Exception as exc:
        report["tree_shap"] = {"status": "error", "error": repr(exc)}

    try:
        export_info = export_xgboost(classifier, X_cls_train.shape[1], EXPORT_DIR / "xgboost_classifier.onnx")
        onnx_model = onnx.load(EXPORT_DIR / "xgboost_classifier.onnx")
        onnx.checker.check_model(onnx_model)
        session = ort.InferenceSession(str(EXPORT_DIR / "xgboost_classifier.onnx"), providers=["CPUExecutionProvider"])
        report["xgboost_classifier"] = {
            "status": "ok",
            **export_info,
            "browser_friendly": export_info["bytes"] < 20_000_000,
            "parity": compare(session, X_cls_test, reference_cls),
        }
    except Exception as exc:
        report["xgboost_classifier"] = {"status": "error", "error": repr(exc)}

    try:
        export_info = export_lightgbm(lightgbm_classifier, X_cls_train.shape[1], EXPORT_DIR / "lightgbm_classifier.onnx")
        onnx_model = onnx.load(EXPORT_DIR / "lightgbm_classifier.onnx")
        onnx.checker.check_model(onnx_model)
        session = ort.InferenceSession(str(EXPORT_DIR / "lightgbm_classifier.onnx"), providers=["CPUExecutionProvider"])
        report["lightgbm_classifier"] = {
            "status": "ok",
            **export_info,
            "browser_friendly": export_info["bytes"] < 20_000_000,
            "parity": compare(session, X_cls_test, reference_lgbm_cls),
        }
    except Exception as exc:
        report["lightgbm_classifier"] = {"status": "error", "error": repr(exc)}

    try:
        export_info = export_lightgbm(lightgbm_regressor, X_reg_train.shape[1], EXPORT_DIR / "lightgbm_regressor.onnx")
        onnx_model = onnx.load(EXPORT_DIR / "lightgbm_regressor.onnx")
        onnx.checker.check_model(onnx_model)
        session = ort.InferenceSession(str(EXPORT_DIR / "lightgbm_regressor.onnx"), providers=["CPUExecutionProvider"])
        report["lightgbm_regressor"] = {
            "status": "ok",
            **export_info,
            "browser_friendly": export_info["bytes"] < 20_000_000,
            "parity": compare(session, X_reg_test, reference_lgbm_reg),
        }
    except Exception as exc:
        report["lightgbm_regressor"] = {"status": "error", "error": repr(exc)}

    try:
        export_info = export_sklearn(regressor, X_reg_train.shape[1], EXPORT_DIR / "random_forest_regressor.onnx")
        onnx_model = onnx.load(EXPORT_DIR / "random_forest_regressor.onnx")
        onnx.checker.check_model(onnx_model)
        session = ort.InferenceSession(str(EXPORT_DIR / "random_forest_regressor.onnx"), providers=["CPUExecutionProvider"])
        report["random_forest_regressor"] = {
            "status": "ok",
            **export_info,
            "browser_friendly": export_info["bytes"] < 20_000_000,
            "parity": compare(session, X_reg_test, reference_reg),
        }
    except Exception as exc:
        report["random_forest_regressor"] = {"status": "error", "error": repr(exc)}

    if (
        report.get("xgboost_classifier", {}).get("status") == "ok"
        and report.get("lightgbm_regressor", {}).get("status") == "ok"
    ):
        cls_train_global = internal_idx[cls_keep][train_rel]
        reg_train_global = internal_idx[reg_train]
        ad_train_global = np.union1d(cls_train_global, reg_train_global)
        ad_morgan = morgan[ad_train_global]
        tree_fingerprints_path = EXPORT_DIR / "tree_training_fingerprints.bin"
        tree_fingerprints_path.write_bytes(
            np.packbits(ad_morgan, axis=1, bitorder="little").tobytes()
        )
        ad = applicability_domain(ad_morgan)

        spec = {
            "schema_version": 1,
            "source": "ChEMBL_37",
            "target": "CHEMBL203",
            "endpoint": "IC50 -> pIC50",
            "features": {
                "morgan": {
                    "radius": 2,
                    "nBits": 2048,
                    "bitOrder": "lsb",
                },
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
            "classification": {
                "name": "XGBoost",
                "onnx": "/models/egfr/onnx/xgboost_classifier.onnx",
                "scaler": {
                    "mean": scaler_cls.mean_.tolist(),
                    "scale": scaler_cls.scale_.tolist(),
                },
                "calibration": {
                    "a": float(calibrator.coef_[0][0]),
                    "b": float(calibrator.intercept_[0]),
                },
                "decision_threshold": float(decision_threshold),
                "metrics": classification_test_metrics,
                "conformal": {
                    "method": "split_conformal_probability",
                    "coverage": 0.9,
                    "alpha": 0.1,
                    "q": classification_q,
                    "n_calibration": int(len(val_rel)),
                },
                "training": {
                    "n_train": int(len(train_rel)),
                    "n_val": int(len(val_rel)),
                    "n_test": int(len(test_rel)),
                },
            },
            "regression": {
                "name": "LightGBM",
                "onnx": "/models/egfr/onnx/lightgbm_regressor.onnx",
                "scaler": {
                    "mean": scaler_reg.mean_.tolist(),
                    "scale": scaler_reg.scale_.tolist(),
                },
                "metrics": regression_test_metrics,
                "conformal": {
                    "method": "split_conformal_absolute_error",
                    "coverage": 0.9,
                    "alpha": 0.1,
                    "q": regression_q,
                    "n_calibration": int(len(reg_val)),
                    "unit": "pIC50",
                },
                "training": {
                    "n_train": int(len(reg_train)),
                    "n_test": int(len(reg_test)),
                },
            },
            "applicability_domain": {
                **ad,
                "training_fingerprints": "/models/egfr/onnx/tree_training_fingerprints.bin",
                "count": int(len(ad_train_global)),
                "n_bits": 2048,
            },
        }
        spec_path = EXPORT_DIR / "qsar_tree_spec.json"
        spec_path.write_text(json.dumps(spec, indent=2, allow_nan=False), encoding="utf-8")
        report["tree_spec"] = {
            "path": str(spec_path.relative_to(REPO)),
            "fingerprints": str(tree_fingerprints_path.relative_to(REPO)),
            "fingerprints_bytes": tree_fingerprints_path.stat().st_size,
            "applicability_domain": ad,
        }

    REPORT_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
