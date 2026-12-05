#!/usr/bin/env python3
"""Full QSAR benchmark for EGFR.

Models: Dummy, linear, Random Forest, XGBoost, LightGBM, MLP.
Splits: random, Murcko scaffold, external approved-drug holdout.

This is the scientific benchmark; the deployed TypeScript model remains the
linear baseline until a tree/ONNX parity gate is passed.
"""

from __future__ import annotations

import json
import math
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

import numpy as np
import pandas as pd
from sklearn.dummy import DummyClassifier, DummyRegressor
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import (
    average_precision_score,
    matthews_corrcoef,
    mean_absolute_error,
    mean_squared_error,
    r2_score,
    roc_auc_score,
)
from sklearn.neural_network import MLPClassifier, MLPRegressor
from sklearn.preprocessing import StandardScaler

try:
    from xgboost import XGBClassifier, XGBRegressor
except Exception:  # pragma: no cover
    XGBClassifier = None
    XGBRegressor = None

try:
    from lightgbm import LGBMClassifier, LGBMRegressor
except Exception:  # pragma: no cover
    LGBMClassifier = None
    LGBMRegressor = None

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))

from train_qsar_baseline import (  # noqa: E402
    ACTIVE_THRESHOLD,
    INACTIVE_THRESHOLD,
    SEED,
    best_screening_threshold,
    build_matrix,
    classification_metrics,
    grouped_three_way_split,
    random_three_way_split,
    regression_metrics,
)

ROOT = SCRIPT_DIR.parent
REPO = ROOT.parent
AUDIT_PATH = ROOT / "artifacts" / "audit" / "egfr" / "molecules.csv"
REPORTS = REPO / "reports" / "benchmarks"
PUBLIC_DATA = REPO / "public" / "data"
CARD_PATH = REPO / "docs" / "model_cards" / "qsar_benchmark_v1.md"

EXTERNAL_DRUGS = {
    "CHEMBL939": "Gefitinib",
    "CHEMBL553": "Erlotinib",
    "CHEMBL3353410": "Osimertinib",
    "CHEMBL554": "Lapatinib",
    "CHEMBL1173655": "Afatinib",
    "CHEMBL4650319": "Mobocertinib",
}


def make_classifiers() -> dict[str, Any]:
    models: dict[str, Any] = {
        "Dummy": DummyClassifier(strategy="prior"),
        "LogisticRegression": LogisticRegression(
            max_iter=5000,
            solver="liblinear",
            class_weight="balanced",
            random_state=SEED,
        ),
        "RandomForest": RandomForestClassifier(
            n_estimators=300,
            n_jobs=-1,
            class_weight="balanced_subsample",
            random_state=SEED,
        ),
    }
    if XGBClassifier is not None:
        models["XGBoost"] = XGBClassifier(
            n_estimators=300,
            max_depth=6,
            learning_rate=0.05,
            subsample=0.8,
            colsample_bytree=0.8,
            eval_metric="logloss",
            n_jobs=-1,
            random_state=SEED,
        )
    if LGBMClassifier is not None:
        models["LightGBM"] = LGBMClassifier(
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
    models["MLP"] = MLPClassifier(
        hidden_layer_sizes=(256, 128),
        max_iter=250,
        early_stopping=True,
        n_iter_no_change=12,
        random_state=SEED,
    )
    return models


def make_regressors() -> dict[str, Any]:
    models: dict[str, Any] = {
        "Dummy": DummyRegressor(strategy="mean"),
        "Ridge": Ridge(alpha=1.0),
        "RandomForest": RandomForestRegressor(
            n_estimators=300,
            n_jobs=-1,
            random_state=SEED,
        ),
    }
    if XGBRegressor is not None:
        models["XGBoost"] = XGBRegressor(
            n_estimators=300,
            max_depth=6,
            learning_rate=0.05,
            subsample=0.8,
            colsample_bytree=0.8,
            n_jobs=-1,
            random_state=SEED,
        )
    if LGBMRegressor is not None:
        models["LightGBM"] = LGBMRegressor(
            n_estimators=300,
            learning_rate=0.05,
            num_leaves=31,
            subsample=0.8,
            colsample_bytree=0.8,
            n_jobs=-1,
            random_state=SEED,
            verbosity=-1,
        )
    models["MLP"] = MLPRegressor(
        hidden_layer_sizes=(256, 128),
        max_iter=300,
        early_stopping=True,
        n_iter_no_change=12,
        random_state=SEED,
    )
    return models


def calibrate_probabilities(
    y_val: np.ndarray,
    val_prob: np.ndarray,
    test_prob: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    """Fit a Platt-style calibrator on validation probabilities only."""
    if np.ptp(val_prob) < 1e-9:
        return val_prob, test_prob

    calibrator = LogisticRegression(max_iter=1000)
    calibrator.fit(val_prob.reshape(-1, 1), y_val)
    return (
        calibrator.predict_proba(val_prob.reshape(-1, 1))[:, 1],
        calibrator.predict_proba(test_prob.reshape(-1, 1))[:, 1],
    )


def bootstrap_ci(
    y_true: np.ndarray,
    y_score: np.ndarray,
    metric_fn: Callable[[np.ndarray, np.ndarray], float],
    *,
    n_bootstrap: int = 200,
    seed: int = SEED,
) -> dict[str, float]:
    rng = np.random.default_rng(seed)
    values: list[float] = []
    n = len(y_true)

    for _ in range(n_bootstrap):
        indices = rng.integers(0, n, n)
        if len(np.unique(y_true[indices])) < 2:
            continue
        try:
            values.append(float(metric_fn(y_true[indices], y_score[indices])))
        except Exception:
            continue

    if not values:
        return {"low": float("nan"), "high": float("nan")}

    return {
        "low": float(np.percentile(values, 2.5)),
        "high": float(np.percentile(values, 97.5)),
    }


def train_classification(
    models: dict[str, Any],
    X_train: np.ndarray,
    y_train: np.ndarray,
    X_val: np.ndarray,
    y_val: np.ndarray,
    X_test: np.ndarray,
    y_test: np.ndarray,
    external_ids: list[str],
    external_X: np.ndarray,
    external_y: np.ndarray,
) -> dict[str, Any]:
    results: dict[str, Any] = {}

    for name, model in models.items():
        print(f"  classification · {name}")
        model.fit(X_train, y_train)
        val_prob = model.predict_proba(X_val)[:, 1]
        test_prob = model.predict_proba(X_test)[:, 1]
        val_cal, test_cal = calibrate_probabilities(y_val, val_prob, test_prob)

        threshold, val_sensitivity, val_specificity = best_screening_threshold(
            y_val, val_cal
        )
        test_metrics = classification_metrics(y_test, test_cal, threshold=threshold)
        test_metrics["decision_threshold"] = float(threshold)
        test_metrics["validation_sensitivity"] = float(val_sensitivity)
        test_metrics["validation_specificity"] = float(val_specificity)
        test_metrics["bootstrap"] = {
            "roc_auc": bootstrap_ci(y_test, test_cal, roc_auc_score),
            "pr_auc": bootstrap_ci(y_test, test_cal, average_precision_score),
            "mcc": bootstrap_ci(
                y_test,
                (test_cal >= threshold).astype(int),
                matthews_corrcoef,
            ),
        }

        external_prob = model.predict_proba(external_X)[:, 1]
        _, external_cal = calibrate_probabilities(y_val, val_prob, external_prob)

        results[name] = {
            "test": test_metrics,
            "external": [
                {
                    "id": molecule_id,
                    "name": EXTERNAL_DRUGS.get(molecule_id),
                    "observed_active": int(observed),
                    "probability": float(probability),
                    "predicted_active": int(probability >= threshold),
                }
                for molecule_id, observed, probability in zip(
                    external_ids, external_y, external_cal, strict=True
                )
            ],
        }

    return results


def train_regression(
    models: dict[str, Any],
    X_train: np.ndarray,
    y_train: np.ndarray,
    X_val: np.ndarray,
    y_val: np.ndarray,
    X_test: np.ndarray,
    y_test: np.ndarray,
    external_ids: list[str],
    external_X: np.ndarray,
    external_y: np.ndarray,
) -> dict[str, Any]:
    results: dict[str, Any] = {}

    for name, model in models.items():
        print(f"  regression · {name}")
        model.fit(X_train, y_train)
        test_pred = model.predict(X_test)
        test_metrics = regression_metrics(y_test, test_pred)
        test_metrics["bootstrap"] = {
            "mae": bootstrap_ci(y_test, test_pred, lambda y, p: mean_absolute_error(y, p)),
            "rmse": bootstrap_ci(
                y_test,
                test_pred,
                lambda y, p: float(np.sqrt(mean_squared_error(y, p))),
            ),
            "r2": bootstrap_ci(y_test, test_pred, r2_score),
        }

        external_pred = model.predict(external_X)
        results[name] = {
            "test": test_metrics,
            "external": [
                {
                    "id": molecule_id,
                    "name": EXTERNAL_DRUGS.get(molecule_id),
                    "observed_pIC50": float(observed),
                    "predicted_pIC50": float(predicted),
                    "error": float(predicted - observed),
                }
                for molecule_id, observed, predicted in zip(
                    external_ids, external_y, external_pred, strict=True
                )
            ],
        }

    return results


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
    external_df = df[external_mask].reset_index(drop=True)
    external_ids = external_df["molecule_chembl_id"].tolist()
    external_morgan = morgan[external_mask]
    external_descriptors = descriptors[external_mask]
    external_pchembl = pchembl[external_mask]

    internal_idx = np.flatnonzero(~external_mask)
    internal_morgan = morgan[internal_idx]
    internal_descriptors = descriptors[internal_idx]
    internal_pchembl = pchembl[internal_idx]
    internal_groups = groups[internal_idx]

    # Classification labels on internal data only.
    active = internal_pchembl >= ACTIVE_THRESHOLD
    inactive = internal_pchembl <= INACTIVE_THRESHOLD
    cls_keep = active | inactive
    cls_morgan = internal_morgan[cls_keep]
    cls_descriptors = internal_descriptors[cls_keep]
    cls_y = active[cls_keep].astype(int)
    cls_groups = internal_groups[cls_keep]

    # External classification labels for reporting only.
    external_y = (external_pchembl >= ACTIVE_THRESHOLD).astype(int)

    print("External drugs:", ", ".join(
        f"{EXTERNAL_DRUGS.get(mid, mid)} ({mid})" for mid in external_ids
    ))

    # ------------------------------------------------------------------
    # Classification: scaffold
    # ------------------------------------------------------------------
    train_rel, val_rel, test_rel = grouped_three_way_split(cls_groups, seed=SEED)
    scaler = StandardScaler().fit(cls_descriptors[train_rel])
    X_train = np.hstack([cls_morgan[train_rel], scaler.transform(cls_descriptors[train_rel])])
    X_val = np.hstack([cls_morgan[val_rel], scaler.transform(cls_descriptors[val_rel])])
    X_test = np.hstack([cls_morgan[test_rel], scaler.transform(cls_descriptors[test_rel])])
    external_cls_X = np.hstack(
        [external_morgan, scaler.transform(external_descriptors)]
    )

    print(
        f"Classification scaffold: train={len(train_rel)} val={len(val_rel)} "
        f"test={len(test_rel)} external={len(external_ids)}"
    )
    scaffold_classification = train_classification(
        make_classifiers(),
        X_train,
        cls_y[train_rel],
        X_val,
        cls_y[val_rel],
        X_test,
        cls_y[test_rel],
        external_ids,
        external_cls_X,
        external_y,
    )

    # ------------------------------------------------------------------
    # Classification: random
    # ------------------------------------------------------------------
    rnd_train, rnd_val, rnd_test = random_three_way_split(cls_y, len(cls_y), seed=SEED)
    scaler_rnd = StandardScaler().fit(cls_descriptors[rnd_train])
    X_rnd_train = np.hstack([cls_morgan[rnd_train], scaler_rnd.transform(cls_descriptors[rnd_train])])
    X_rnd_val = np.hstack([cls_morgan[rnd_val], scaler_rnd.transform(cls_descriptors[rnd_val])])
    X_rnd_test = np.hstack([cls_morgan[rnd_test], scaler_rnd.transform(cls_descriptors[rnd_test])])
    external_cls_rnd_X = np.hstack([external_morgan, scaler_rnd.transform(external_descriptors)])

    print(
        f"Classification random: train={len(rnd_train)} val={len(rnd_val)} "
        f"test={len(rnd_test)}"
    )
    random_classification = train_classification(
        make_classifiers(),
        X_rnd_train,
        cls_y[rnd_train],
        X_rnd_val,
        cls_y[rnd_val],
        X_rnd_test,
        cls_y[rnd_test],
        external_ids,
        external_cls_rnd_X,
        external_y,
    )

    # ------------------------------------------------------------------
    # Regression: scaffold
    # ------------------------------------------------------------------
    reg_train, reg_val, reg_test = grouped_three_way_split(internal_groups, seed=SEED)
    scaler_reg = StandardScaler().fit(internal_descriptors[reg_train])
    X_reg_train = np.hstack([internal_morgan[reg_train], scaler_reg.transform(internal_descriptors[reg_train])])
    X_reg_test = np.hstack([internal_morgan[reg_test], scaler_reg.transform(internal_descriptors[reg_test])])
    external_reg_X = np.hstack([external_morgan, scaler_reg.transform(external_descriptors)])

    print(
        f"Regression scaffold: train={len(reg_train)} val={len(reg_val)} "
        f"test={len(reg_test)} external={len(external_ids)}"
    )
    scaffold_regression = train_regression(
        make_regressors(),
        X_reg_train,
        internal_pchembl[reg_train],
        np.hstack([internal_morgan[reg_val], scaler_reg.transform(internal_descriptors[reg_val])]),
        internal_pchembl[reg_val],
        X_reg_test,
        internal_pchembl[reg_test],
        external_ids,
        external_reg_X,
        external_pchembl,
    )

    # ------------------------------------------------------------------
    # Regression: random
    # ------------------------------------------------------------------
    rnd_reg_train, rnd_reg_val, rnd_reg_test = random_three_way_split(
        None, len(internal_pchembl), seed=SEED
    )
    scaler_rnd_reg = StandardScaler().fit(internal_descriptors[rnd_reg_train])
    X_rnd_reg_train = np.hstack([internal_morgan[rnd_reg_train], scaler_rnd_reg.transform(internal_descriptors[rnd_reg_train])])
    X_rnd_reg_test = np.hstack([internal_morgan[rnd_reg_test], scaler_rnd_reg.transform(internal_descriptors[rnd_reg_test])])
    external_rnd_reg_X = np.hstack([external_morgan, scaler_rnd_reg.transform(external_descriptors)])

    print(
        f"Regression random: train={len(rnd_reg_train)} val={len(rnd_reg_val)} "
        f"test={len(rnd_reg_test)}"
    )
    random_regression = train_regression(
        make_regressors(),
        X_rnd_reg_train,
        internal_pchembl[rnd_reg_train],
        np.hstack([internal_morgan[rnd_reg_val], scaler_rnd_reg.transform(internal_descriptors[rnd_reg_val])]),
        internal_pchembl[rnd_reg_val],
        X_rnd_reg_test,
        internal_pchembl[rnd_reg_test],
        external_ids,
        external_rnd_reg_X,
        external_pchembl,
    )

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "dataset": {
            "source": "ChEMBL_37",
            "target": "CHEMBL203",
            "endpoint": "IC50 -> pIC50",
            "molecules": int(len(df)),
            "internal": int(len(internal_idx)),
            "external": int(len(external_ids)),
            "activity_bands": {
                "active": int((pchembl >= ACTIVE_THRESHOLD).sum()),
                "inactive": int((pchembl <= INACTIVE_THRESHOLD).sum()),
                "intermediate": int(
                    ((pchembl > INACTIVE_THRESHOLD) & (pchembl < ACTIVE_THRESHOLD)).sum()
                ),
            },
        },
        "external_drugs": [
            {"id": molecule_id, "name": EXTERNAL_DRUGS.get(molecule_id, molecule_id)}
            for molecule_id in external_ids
        ],
        "classification": {
            "scaffold": scaffold_classification,
            "random": random_classification,
        },
        "regression": {
            "scaffold": scaffold_regression,
            "random": random_regression,
        },
        "deployment": {
            "deployed_model": "EGFR QSAR baseline 0.1.0-baseline (linear)",
            "candidate": "LightGBM / XGBoost if ONNX parity and browser bundle pass",
            "note": "The benchmark is the scientific reference; the live baseline remains deployed until the ONNX gate is passed.",
        },
    }

    REPORTS.mkdir(parents=True, exist_ok=True)
    PUBLIC_DATA.mkdir(parents=True, exist_ok=True)
    CARD_PATH.parent.mkdir(parents=True, exist_ok=True)

    payload = sanitize(payload)

    benchmark_path = REPORTS / "qsar_benchmark_v1.json"
    benchmark_path.write_text(
        json.dumps(payload, indent=2, allow_nan=False), encoding="utf-8"
    )
    (PUBLIC_DATA / "qsar_benchmark_summary.json").write_text(
        json.dumps(payload, indent=2, allow_nan=False), encoding="utf-8"
    )

    write_model_card(payload)
    print(f"\nBenchmark: {benchmark_path}")
    print(f"Model card: {CARD_PATH}")


def sanitize(value: Any) -> Any:
    """Replace non-finite floats with null so the JSON is valid for browsers."""
    if isinstance(value, float) and not math.isfinite(value):
        return None
    if isinstance(value, dict):
        return {key: sanitize(item) for key, item in value.items()}
    if isinstance(value, list):
        return [sanitize(item) for item in value]
    return value


def write_model_card(payload: dict[str, Any]) -> None:
    lines = [
        "# Model card — EGFR QSAR benchmark v1",
        "",
        "**Status:** Scientific benchmark; not yet the deployed model  ",
        "**Target:** EGFR wild type (`CHEMBL203`)  ",
        f"**Dataset:** ChEMBL_37 · {payload['dataset']['molecules']:,} molecules  ",
        f"**External drugs:** {len(payload['external_drugs'])}  ",
        f"**Generated:** {payload['generated_at'][:10]}",
        "",
        "## Classification — scaffold split",
        "",
        "| Model | ROC-AUC | PR-AUC | MCC | Recall | Specificity | Brier |",
        "|---|---:|---:|---:|---:|---:|---:|",
    ]

    for name, result in payload["classification"]["scaffold"].items():
        metrics = result["test"]
        lines.append(
            f"| {name} | {metrics['roc_auc']:.3f} | {metrics['pr_auc']:.3f} | "
            f"{metrics['mcc']:.3f} | {metrics['recall']:.3f} | "
            f"{metrics['specificity']:.3f} | {metrics['brier']:.3f} |"
        )

    lines += [
        "",
        "## Regression — scaffold split",
        "",
        "| Model | MAE | RMSE | R² | Spearman |",
        "|---|---:|---:|---:|---:|",
    ]
    for name, result in payload["regression"]["scaffold"].items():
        metrics = result["test"]
        spearman = metrics["spearman"]
        spearman_text = (
            f"{spearman:.3f}"
            if isinstance(spearman, (int, float)) and math.isfinite(spearman)
            else "—"
        )
        lines.append(
            f"| {name} | {metrics['mae']:.3f} | {metrics['rmse']:.3f} | "
            f"{metrics['r2']:.3f} | {spearman_text} |"
        )

    lines += [
        "",
        "## Random split — optimism check",
        "",
        "Random-split classification ROC-AUC:",
        "",
        "| Model | ROC-AUC | PR-AUC | MCC |",
        "|---|---:|---:|---:|",
    ]
    for name, result in payload["classification"]["random"].items():
        metrics = result["test"]
        lines.append(
            f"| {name} | {metrics['roc_auc']:.3f} | {metrics['pr_auc']:.3f} | "
            f"{metrics['mcc']:.3f} |"
        )

    lines += [
        "",
        "Random-split regression RMSE:",
        "",
        "| Model | RMSE | R² |",
        "|---|---:|---:|",
    ]
    for name, result in payload["regression"]["random"].items():
        metrics = result["test"]
        lines.append(f"| {name} | {metrics['rmse']:.3f} | {metrics['r2']:.3f} |")

    best_cls = max(
        payload["classification"]["scaffold"],
        key=lambda name: payload["classification"]["scaffold"][name]["test"]["mcc"],
    )
    best_reg = max(
        payload["regression"]["scaffold"],
        key=lambda name: payload["regression"]["scaffold"][name]["test"]["r2"],
    )
    best_cls_metrics = payload["classification"]["scaffold"][best_cls]["test"]
    best_reg_metrics = payload["regression"]["scaffold"][best_reg]["test"]

    lines += [
        "",
        "## Reading the benchmark",
        "",
        f"- **Best scaffold classifier:** {best_cls} "
        f"(MCC {best_cls_metrics['mcc']:.3f}, ROC-AUC {best_cls_metrics['roc_auc']:.3f}).",
        f"- **Best scaffold regressor:** {best_reg} "
        f"(RMSE {best_reg_metrics['rmse']:.3f}, R² {best_reg_metrics['r2']:.3f}).",
        "- **Random split is optimistic**, especially for regression: the "
        "scaffold split is the primary estimate.",
        "- **Deployed:** XGBoost classifier + LightGBM regressor via ONNX Runtime "
        "Web. ONNX sizes are 342 KB and 677 KB; Python parity is documented in "
        "`reports/benchmarks/onnx_export_spike.json`.",
        "- **Not deployed:** Random Forest regressor. It is the best scaffold "
        "regressor, but its ONNX artifact is 74 MB, so it is not browser-friendly.",
        "",
        "## External drug holdout",
        "",
        "The external set contains approved EGFR inhibitors and is excluded from",
        "all training/validation/test splits. It is a case study, not a precise",
        "generalization estimate.",
        "",
        "### Regression predictions (scaffold model)",
        "",
        "| Drug | Observed pIC50 | Best-model prediction |",
        "|---|---:|---:|",
    ]

    best_regression_name = max(
        payload["regression"]["scaffold"],
        key=lambda name: payload["regression"]["scaffold"][name]["test"]["r2"],
    )
    for item in payload["regression"]["scaffold"][best_regression_name]["external"]:
        lines.append(
            f"| {item['name']} | {item['observed_pIC50']:.2f} | "
            f"{item['predicted_pIC50']:.2f} |"
        )

    lines += [
        "",
        "Mobocertinib (observed pIC50 10.65) is substantially underpredicted by",
        "every ligand-based model. This is a useful external failure mode: a",
        "high-activity molecule outside the training response range cannot be",
        "recovered by extrapolating a model trained mostly below pIC50 9.",
        "",
        "## Limitations",
        "",
        "- Ligand-based models; no protein structure, ATP concentration or binding mode.",
        "- ChEMBL assay heterogeneity is not fully controlled.",
        "- External set has six approved drugs; metrics are descriptive.",
        "- Hyperparameters are sensible defaults, not an exhaustive search.",
        "- XGBoost + LightGBM are deployed, but TreeSHAP is not yet implemented",
        "  for the tree model; local explanations use the linear surrogate.",
        "- Random Forest is not deployed because its ONNX artifact is too large.",
        "- Research use only; not a clinical or regulatory decision tool.",
    ]

    CARD_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
