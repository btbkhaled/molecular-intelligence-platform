#!/usr/bin/env python3
"""Train a deployable QSAR baseline for EGFR.

This is deliberately a baseline, not the final benchmark:

- logistic regression for active/inactive classification;
- ridge regression for pIC50;
- Morgan 2048 bits + RDKit descriptors;
- Murcko scaffold split as the primary validation view;
- Platt calibration fitted on the validation split only.

The exported JSON is consumed by the TypeScript application. The feature
specification is part of the artifact: descriptor order, scaling parameters,
Morgan radius/nBits and bit order must not change without a new model version.
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from rdkit import Chem, RDLogger
from rdkit.Chem import Descriptors, Lipinski, rdFingerprintGenerator, rdMolDescriptors
from scipy.stats import pearsonr, spearmanr
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import (
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    matthews_corrcoef,
    mean_absolute_error,
    mean_squared_error,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import GroupShuffleSplit, train_test_split
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parent
AUDIT_PATH = ROOT / "artifacts" / "audit" / "egfr" / "molecules.csv"
PUBLIC_DIR = REPO / "public" / "models" / "egfr"
PUBLIC_DATA_DIR = REPO / "public" / "data"
REPORTS_DIR = REPO / "reports" / "benchmarks"
CARD_PATH = REPO / "docs" / "model_cards" / "qsar_baseline_egfr.md"

RDLogger.DisableLog("rdApp.*")

SEED = 42
MORGAN_RADIUS = 2
MORGAN_BITS = 2048
ACTIVE_THRESHOLD = 6.0
INACTIVE_THRESHOLD = 5.5

DESCRIPTOR_SPECS: list[dict[str, Any]] = [
    {
        "key": "amw",
        "label": "Molecular weight",
        "unit": "Da",
        "digits": 1,
        "python": lambda mol: Descriptors.MolWt(mol),
    },
    {
        "key": "CrippenClogP",
        "label": "cLogP",
        "unit": "",
        "digits": 2,
        "python": lambda mol: Descriptors.MolLogP(mol),
    },
    {
        "key": "tpsa",
        "label": "TPSA",
        "unit": "Å²",
        "digits": 1,
        "python": lambda mol: Descriptors.TPSA(mol),
    },
    {
        "key": "lipinskiHBD",
        "label": "H-bond donors",
        "unit": "",
        "digits": 0,
        "python": lambda mol: Lipinski.NumHDonors(mol),
    },
    {
        "key": "lipinskiHBA",
        "label": "H-bond acceptors",
        "unit": "",
        "digits": 0,
        "python": lambda mol: Lipinski.NumHAcceptors(mol),
    },
    {
        "key": "NumRotatableBonds",
        "label": "Rotatable bonds",
        "unit": "",
        "digits": 0,
        "python": lambda mol: Descriptors.NumRotatableBonds(mol),
    },
    {
        "key": "NumRings",
        "label": "Rings",
        "unit": "",
        "digits": 0,
        "python": lambda mol: rdMolDescriptors.CalcNumRings(mol),
    },
    {
        "key": "NumAromaticRings",
        "label": "Aromatic rings",
        "unit": "",
        "digits": 0,
        "python": lambda mol: rdMolDescriptors.CalcNumAromaticRings(mol),
    },
    {
        "key": "FractionCSP3",
        "label": "Fraction Csp3",
        "unit": "",
        "digits": 3,
        "python": lambda mol: rdMolDescriptors.CalcFractionCSP3(mol),
    },
    {
        "key": "NumHeteroatoms",
        "label": "Heteroatoms",
        "unit": "",
        "digits": 0,
        "python": lambda mol: rdMolDescriptors.CalcNumHeteroatoms(mol),
    },
    {
        "key": "NumHeavyAtoms",
        "label": "Heavy atoms",
        "unit": "",
        "digits": 0,
        "python": lambda mol: mol.GetNumHeavyAtoms(),
    },
    {
        "key": "labuteASA",
        "label": "Labute ASA",
        "unit": "Å²",
        "digits": 1,
        "python": lambda mol: rdMolDescriptors.CalcLabuteASA(mol),
    },
]

GENERATOR = rdFingerprintGenerator.GetMorganGenerator(
    radius=MORGAN_RADIUS,
    fpSize=MORGAN_BITS,
)


def smiles_to_features(smiles: str) -> tuple[np.ndarray, np.ndarray] | None:
    mol = Chem.MolFromSmiles(smiles)
    if mol is None:
        return None

    try:
        morgan = np.asarray(GENERATOR.GetFingerprintAsNumPy(mol), dtype=np.uint8)
        descriptors = np.array(
            [float(spec["python"](mol)) for spec in DESCRIPTOR_SPECS],
            dtype=np.float64,
        )
    except Exception:
        return None

    if morgan.shape[0] != MORGAN_BITS or not np.isfinite(descriptors).all():
        return None

    return morgan.astype(np.uint8), descriptors


def build_matrix(df: pd.DataFrame) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    morgan_rows: list[np.ndarray] = []
    descriptor_rows: list[np.ndarray] = []
    keep: list[int] = []

    for index, row in df.iterrows():
        features = smiles_to_features(str(row["canonical_smiles"]))
        if features is None:
            continue
        morgan, descriptors = features
        morgan_rows.append(morgan)
        descriptor_rows.append(descriptors)
        keep.append(int(index))

    if not keep:
        raise RuntimeError("No valid molecules were featurized.")

    return (
        np.vstack(morgan_rows),
        np.vstack(descriptor_rows),
        np.asarray(keep, dtype=int),
    )


def grouped_three_way_split(
    groups: np.ndarray,
    *,
    seed: int,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Return 80/10/10 train/val/test indices without scaffold overlap."""
    gss_outer = GroupShuffleSplit(n_splits=1, test_size=0.1, random_state=seed)
    train_val_idx, test_idx = next(
        gss_outer.split(np.zeros(len(groups)), groups=groups)
    )

    gss_inner = GroupShuffleSplit(n_splits=1, test_size=1 / 9, random_state=seed)
    train_rel, val_rel = next(
        gss_inner.split(
            np.zeros(len(train_val_idx)),
            groups=groups[train_val_idx],
        )
    )

    train_idx = train_val_idx[train_rel]
    val_idx = train_val_idx[val_rel]
    return train_idx, val_idx, test_idx


def random_three_way_split(
    y: np.ndarray | None,
    n: int,
    *,
    seed: int,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    indices = np.arange(n)
    stratify = y if y is not None else None
    train_val_idx, test_idx = train_test_split(
        indices,
        test_size=0.1,
        random_state=seed,
        stratify=stratify,
    )
    stratify_inner = y[train_val_idx] if y is not None else None
    train_idx, val_idx = train_test_split(
        train_val_idx,
        test_size=1 / 9,
        random_state=seed,
        stratify=stratify_inner,
    )
    return np.asarray(train_idx), np.asarray(val_idx), np.asarray(test_idx)


def expected_calibration_error(y_true: np.ndarray, y_prob: np.ndarray, bins: int = 10) -> float:
    boundaries = np.linspace(0.0, 1.0, bins + 1)
    total = 0.0
    for lower, upper in zip(boundaries[:-1], boundaries[1:], strict=True):
        mask = (y_prob >= lower) & (y_prob < upper)
        if not mask.any():
            continue
        total += mask.mean() * abs(y_true[mask].mean() - y_prob[mask].mean())
    return float(total)


def classification_metrics(
    y_true: np.ndarray,
    y_prob: np.ndarray,
    *,
    threshold: float = 0.5,
) -> dict[str, Any]:
    y_pred = (y_prob >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    specificity = tn / (tn + fp) if (tn + fp) else 0.0

    return {
        "n": int(len(y_true)),
        "threshold": float(threshold),
        "prevalence": float(y_true.mean()),
        "roc_auc": float(roc_auc_score(y_true, y_prob)),
        "pr_auc": float(average_precision_score(y_true, y_prob)),
        "mcc": float(matthews_corrcoef(y_true, y_pred)),
        "f1": float(f1_score(y_true, y_pred, zero_division=0)),
        "precision": float(precision_score(y_true, y_pred, zero_division=0)),
        "recall": float(recall_score(y_true, y_pred, zero_division=0)),
        "specificity": float(specificity),
        "brier": float(brier_score_loss(y_true, y_prob)),
        "ece": expected_calibration_error(y_true, y_prob),
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
    }


def best_screening_threshold(
    y_true: np.ndarray,
    y_prob: np.ndarray,
    *,
    min_sensitivity: float = 0.70,
) -> tuple[float, float, float]:
    """Select a screening threshold on validation data.

    Policy: maximize specificity subject to sensitivity >= 70%. This keeps the
    classifier useful as a triage tool without collapsing to the majority class
    or hiding most actives. The threshold is selected on validation only and
    applied unchanged to the test set.
    """
    fpr, tpr, thresholds = roc_curve(y_true, y_prob)
    specificity = 1.0 - fpr
    valid = np.isfinite(thresholds) & (tpr >= min_sensitivity)

    if not valid.any():
        # Fallback: maximize Youden's J if no threshold meets the recall floor.
        youden = tpr - fpr
        best_index = int(np.argmax(youden))
    else:
        candidate = np.where(valid, specificity, -1.0)
        best_index = int(np.argmax(candidate))

    return (
        float(thresholds[best_index]),
        float(tpr[best_index]),
        float(specificity[best_index]),
    )


def print_threshold_table(y_true: np.ndarray, y_prob: np.ndarray) -> None:
    print("Validation threshold scan")
    print("-" * 56)
    print(f"{'threshold':>10} {'sensitivity':>12} {'specificity':>12} {'mcc':>8}")
    for threshold in (0.3, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95):
        prediction = (y_prob >= threshold).astype(int)
        tn, fp, fn, tp = confusion_matrix(y_true, prediction, labels=[0, 1]).ravel()
        sensitivity = tp / (tp + fn) if (tp + fn) else 0.0
        specificity = tn / (tn + fp) if (tn + fp) else 0.0
        mcc = float(matthews_corrcoef(y_true, prediction))
        print(f"{threshold:>10.2f} {sensitivity:>12.3f} {specificity:>12.3f} {mcc:>8.3f}")
    print("-" * 56)


def regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, Any]:
    pearson = pearsonr(y_true, y_pred).statistic if len(y_true) > 2 else float("nan")
    spearman = spearmanr(y_true, y_pred).statistic if len(y_true) > 2 else float("nan")

    return {
        "n": int(len(y_true)),
        "mae": float(mean_absolute_error(y_true, y_pred)),
        "rmse": float(np.sqrt(mean_squared_error(y_true, y_pred))),
        "r2": float(r2_score(y_true, y_pred)),
        "pearson": float(pearson),
        "spearman": float(spearman),
    }


def platt_parameters(scores: np.ndarray, labels: np.ndarray) -> tuple[float, float]:
    calibration = LogisticRegression(max_iter=1000)
    calibration.fit(scores.reshape(-1, 1), labels)
    return float(calibration.coef_[0][0]), float(calibration.intercept_[0])


def sigmoid(value: np.ndarray | float) -> np.ndarray | float:
    return 1.0 / (1.0 + np.exp(-value))


def applicability_domain(
    morgan_train: np.ndarray,
    *,
    sample_size: int = 500,
    seed: int = SEED,
) -> dict[str, Any]:
    rng = np.random.default_rng(seed)
    n = len(morgan_train)
    sample_size = min(sample_size, n)
    sample_idx = rng.choice(n, size=sample_size, replace=False)

    sample = morgan_train[sample_idx].astype(np.float32)
    train = morgan_train.astype(np.float32)

    intersection = sample @ train.T
    sample_counts = sample.sum(axis=1)
    train_counts = train.sum(axis=1)
    union = sample_counts[:, None] + train_counts[None, :] - intersection
    tanimoto = intersection / np.maximum(union, 1.0)

    tanimoto[np.arange(sample_size), sample_idx] = 0.0
    max_similarity = tanimoto.max(axis=1)

    return {
        "method": "max_morgan_tanimoto",
        "sample_size": int(sample_size),
        "in_domain_threshold": float(np.quantile(max_similarity, 0.05)),
        "out_domain_threshold": float(np.quantile(max_similarity, 0.01)),
        "median_max_similarity": float(np.median(max_similarity)),
    }


def main() -> None:
    if not AUDIT_PATH.exists():
        raise SystemExit(
            f"Missing audit dataset: {AUDIT_PATH}. "
            "Run: cd research && uv run python scripts/audit_targets.py --target CHEMBL203"
        )

    df = pd.read_csv(AUDIT_PATH)
    df = df[df["canonical_smiles"].notna() & df["pchembl_median"].notna()].copy()

    morgan_all, descriptors_all, keep = build_matrix(df)
    df = df.iloc[keep].reset_index(drop=True)

    if len(df) != len(morgan_all):
        raise RuntimeError("Feature matrix and dataframe are misaligned.")

    scaffold = df["murcko_scaffold"].fillna("").astype(str).tolist()
    groups = np.asarray(
        [value if value else f"acyclic_{index}" for index, value in enumerate(scaffold)]
    )

    pchembl = df["pchembl_median"].to_numpy(dtype=float)
    active = pchembl >= ACTIVE_THRESHOLD
    inactive = pchembl <= INACTIVE_THRESHOLD
    classification_mask = active | inactive

    # ------------------------------------------------------------------
    # Classification: scaffold split
    # ------------------------------------------------------------------
    cls_idx = np.flatnonzero(classification_mask)
    cls_morgan = morgan_all[cls_idx]
    cls_desc = descriptors_all[cls_idx]
    cls_y = active[cls_idx].astype(int)
    cls_groups = groups[cls_idx]

    cls_train, cls_val, cls_test = grouped_three_way_split(cls_groups, seed=SEED)
    scaler_cls = StandardScaler().fit(cls_desc[cls_train])

    X_cls_train = np.hstack([cls_morgan[cls_train], scaler_cls.transform(cls_desc[cls_train])])
    X_cls_val = np.hstack([cls_morgan[cls_val], scaler_cls.transform(cls_desc[cls_val])])
    X_cls_test = np.hstack([cls_morgan[cls_test], scaler_cls.transform(cls_desc[cls_test])])

    classifier = LogisticRegression(
        max_iter=5000,
        solver="liblinear",
        class_weight="balanced",
        random_state=SEED,
    )
    classifier.fit(X_cls_train, cls_y[cls_train])

    val_scores = classifier.decision_function(X_cls_val)
    platt_a, platt_b = platt_parameters(val_scores, cls_y[cls_val])
    val_prob = np.asarray(sigmoid(platt_a * val_scores + platt_b))
    print_threshold_table(cls_y[cls_val], val_prob)
    decision_threshold, validation_sensitivity, validation_specificity = best_screening_threshold(
        cls_y[cls_val], val_prob
    )

    test_scores = classifier.decision_function(X_cls_test)
    test_prob = np.asarray(sigmoid(platt_a * test_scores + platt_b))

    # Linear SHAP: for a linear model, the exact contribution of feature j is
    # coef_j * (x_j - E[x_j]). The expected value is computed on the training
    # split only. Descriptor features are already scaled (mean 0).
    classification_coefficients = classifier.coef_[0]
    feature_means = np.concatenate(
        [
            morgan_all[cls_train].mean(axis=0),
            np.zeros(len(DESCRIPTOR_SPECS), dtype=np.float64),
        ]
    )
    centered_train = X_cls_train - feature_means
    mean_abs_contribution = np.mean(
        np.abs(centered_train * classification_coefficients), axis=0
    )
    base_logit = float(
        classifier.intercept_[0] + np.dot(classification_coefficients, feature_means)
    )
    base_probability = float(sigmoid(platt_a * base_logit + platt_b))

    descriptor_importance = sorted(
        [
            {
                "key": spec["key"],
                "label": spec["label"],
                "mean_abs_shap": float(
                    mean_abs_contribution[MORGAN_BITS + index]
                ),
            }
            for index, spec in enumerate(DESCRIPTOR_SPECS)
        ],
        key=lambda item: item["mean_abs_shap"],
        reverse=True,
    )
    bit_importance = sorted(
        [
            {
                "bit": int(index),
                "mean_abs_shap": float(mean_abs_contribution[index]),
            }
            for index in range(MORGAN_BITS)
        ],
        key=lambda item: item["mean_abs_shap"],
        reverse=True,
    )[:20]

    cls_metrics = {
        "scaffold": {
            "decision_threshold": float(decision_threshold),
            "selection_rule": "max specificity subject to validation sensitivity >= 0.70",
            "validation_sensitivity": float(validation_sensitivity),
            "validation_specificity": float(validation_specificity),
            "validation": classification_metrics(
                cls_y[cls_val], val_prob, threshold=decision_threshold
            ),
            "test": classification_metrics(
                cls_y[cls_test], test_prob, threshold=decision_threshold
            ),
            "split": {
                "n_train": int(len(cls_train)),
                "n_val": int(len(cls_val)),
                "n_test": int(len(cls_test)),
                "active_train": int(cls_y[cls_train].sum()),
                "active_val": int(cls_y[cls_val].sum()),
                "active_test": int(cls_y[cls_test].sum()),
            },
        }
    }

    # ------------------------------------------------------------------
    # Classification: random split (optimistic baseline)
    # ------------------------------------------------------------------
    rnd_train, rnd_val, rnd_test = random_three_way_split(cls_y, len(cls_y), seed=SEED)
    scaler_rnd = StandardScaler().fit(cls_desc[rnd_train])
    X_rnd_train = np.hstack([cls_morgan[rnd_train], scaler_rnd.transform(cls_desc[rnd_train])])
    X_rnd_val = np.hstack([cls_morgan[rnd_val], scaler_rnd.transform(cls_desc[rnd_val])])
    X_rnd_test = np.hstack([cls_morgan[rnd_test], scaler_rnd.transform(cls_desc[rnd_test])])

    rnd_classifier = LogisticRegression(
        max_iter=5000,
        solver="liblinear",
        class_weight="balanced",
        random_state=SEED,
    )
    rnd_classifier.fit(X_rnd_train, cls_y[rnd_train])
    rnd_val_scores = rnd_classifier.decision_function(X_rnd_val)
    rnd_a, rnd_b = platt_parameters(rnd_val_scores, cls_y[rnd_val])
    rnd_val_prob = np.asarray(sigmoid(rnd_a * rnd_val_scores + rnd_b))
    rnd_threshold, _, _ = best_screening_threshold(cls_y[rnd_val], rnd_val_prob)
    rnd_test_prob = np.asarray(sigmoid(rnd_a * rnd_classifier.decision_function(X_rnd_test) + rnd_b))

    cls_metrics["random"] = {
        "decision_threshold": float(rnd_threshold),
        "test": classification_metrics(cls_y[rnd_test], rnd_test_prob, threshold=rnd_threshold),
        "split": {
            "n_train": int(len(rnd_train)),
            "n_val": int(len(rnd_val)),
            "n_test": int(len(rnd_test)),
            "active_test": int(cls_y[rnd_test].sum()),
        },
    }

    # ------------------------------------------------------------------
    # Regression: scaffold split
    # ------------------------------------------------------------------
    reg_train, reg_val, reg_test = grouped_three_way_split(groups, seed=SEED)
    scaler_reg = StandardScaler().fit(descriptors_all[reg_train])

    X_reg_train = np.hstack([morgan_all[reg_train], scaler_reg.transform(descriptors_all[reg_train])])
    X_reg_val = np.hstack([morgan_all[reg_val], scaler_reg.transform(descriptors_all[reg_val])])
    X_reg_test = np.hstack([morgan_all[reg_test], scaler_reg.transform(descriptors_all[reg_test])])

    best_alpha = None
    best_val_rmse = float("inf")
    for alpha in (0.1, 1.0, 10.0, 100.0):
        candidate = Ridge(alpha=alpha).fit(X_reg_train, pchembl[reg_train])
        val_rmse = float(np.sqrt(mean_squared_error(pchembl[reg_val], candidate.predict(X_reg_val))))
        if val_rmse < best_val_rmse:
            best_val_rmse = val_rmse
            best_alpha = alpha

    regressor = Ridge(alpha=best_alpha).fit(X_reg_train, pchembl[reg_train])
    reg_val_pred = regressor.predict(X_reg_val)
    reg_test_pred = regressor.predict(X_reg_test)

    reg_metrics = {
        "scaffold": {
            "validation": regression_metrics(pchembl[reg_val], reg_val_pred),
            "test": regression_metrics(pchembl[reg_test], reg_test_pred),
            "alpha": best_alpha,
            "split": {
                "n_train": int(len(reg_train)),
                "n_val": int(len(reg_val)),
                "n_test": int(len(reg_test)),
            },
        }
    }

    # Random regression split
    rnd_reg_train, rnd_reg_val, rnd_reg_test = random_three_way_split(None, len(pchembl), seed=SEED)
    scaler_rnd_reg = StandardScaler().fit(descriptors_all[rnd_reg_train])
    X_rnd_reg_train = np.hstack([morgan_all[rnd_reg_train], scaler_rnd_reg.transform(descriptors_all[rnd_reg_train])])
    X_rnd_reg_test = np.hstack([morgan_all[rnd_reg_test], scaler_rnd_reg.transform(descriptors_all[rnd_reg_test])])
    rnd_regressor = Ridge(alpha=best_alpha).fit(X_rnd_reg_train, pchembl[rnd_reg_train])
    reg_metrics["random"] = {
        "test": regression_metrics(pchembl[rnd_reg_test], rnd_regressor.predict(X_rnd_reg_test)),
        "split": {
            "n_train": int(len(rnd_reg_train)),
            "n_test": int(len(rnd_reg_test)),
        },
    }

    # ------------------------------------------------------------------
    # Applicability domain and exported artifacts
    # ------------------------------------------------------------------
    # The deployed classifier drives the activity call, so its training set is
    # the reference chemical space for the applicability domain.
    ad = applicability_domain(morgan_all[cls_train])

    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_DATA_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    CARD_PATH.parent.mkdir(parents=True, exist_ok=True)

    packed_train = np.packbits(morgan_all[cls_train], axis=1, bitorder="little")
    (PUBLIC_DIR / "training_fingerprints.bin").write_bytes(packed_train.tobytes())

    descriptor_metadata = [
        {"key": spec["key"], "label": spec["label"], "unit": spec["unit"], "digits": spec["digits"]}
        for spec in DESCRIPTOR_SPECS
    ]

    model_payload = {
        "schema_version": 1,
        "model": {
            "name": "EGFR QSAR baseline",
            "version": "0.1.0-baseline",
            "trained_at": datetime.now(timezone.utc).isoformat(),
            "dataset": "ChEMBL_37",
            "target": "CHEMBL203",
            "endpoint": "pIC50",
            "split": "Murcko scaffold (primary)",
            "seed": SEED,
            "status": "baseline",
        },
        "features": {
            "morgan": {
                "radius": MORGAN_RADIUS,
                "nBits": MORGAN_BITS,
                "bitOrder": "lsb",
            },
            "descriptors": descriptor_metadata,
        },
        "classification": {
            "scaler": {
                "mean": scaler_cls.mean_.tolist(),
                "scale": scaler_cls.scale_.tolist(),
            },
            "active_threshold": ACTIVE_THRESHOLD,
            "inactive_threshold": INACTIVE_THRESHOLD,
            "coefficients": classifier.coef_[0].tolist(),
            "intercept": float(classifier.intercept_[0]),
            "calibration": {"a": platt_a, "b": platt_b},
            "decision_threshold": float(decision_threshold),
            "feature_means": feature_means.tolist(),
            "base_logit": base_logit,
            "base_probability": base_probability,
            "global_importance": {
                "descriptors": descriptor_importance,
                "morgan_bits": bit_importance,
            },
            "metrics": cls_metrics,
            "training": {
                "n_features": int(X_cls_train.shape[1]),
                "n_train": int(len(cls_train)),
                "n_val": int(len(cls_val)),
                "n_test": int(len(cls_test)),
            },
        },
        "regression": {
            "scaler": {
                "mean": scaler_reg.mean_.tolist(),
                "scale": scaler_reg.scale_.tolist(),
            },
            "coefficients": regressor.coef_.tolist(),
            "intercept": float(regressor.intercept_),
            "alpha": best_alpha,
            "metrics": reg_metrics,
            "training": {
                "n_features": int(X_reg_train.shape[1]),
                "n_train": int(len(reg_train)),
                "n_val": int(len(reg_val)),
                "n_test": int(len(reg_test)),
            },
        },
        "applicability_domain": {
            **ad,
            "training_fingerprints": "/models/egfr/training_fingerprints.bin",
            "count": int(len(cls_train)),
            "n_bits": MORGAN_BITS,
        },
        "dataset": {
            "n_molecules": int(len(df)),
            "n_scaffolds": int(df["murcko_scaffold"].fillna("").replace("", np.nan).nunique()),
            "source": "ChEMBL_37",
        },
    }

    model_path = PUBLIC_DIR / "qsar_baseline.json"
    model_path.write_text(json.dumps(model_payload, indent=2), encoding="utf-8")

    benchmark_payload = {
        "model": model_payload["model"],
        "dataset": model_payload["dataset"],
        "classification": model_payload["classification"]["metrics"],
        "regression": model_payload["regression"]["metrics"],
        "applicability_domain": model_payload["applicability_domain"],
        "decision_threshold": model_payload["classification"]["decision_threshold"],
        "base_probability": model_payload["classification"]["base_probability"],
        "global_importance": model_payload["classification"]["global_importance"],
    }
    (REPORTS_DIR / "qsar_baseline.json").write_text(
        json.dumps(benchmark_payload, indent=2),
        encoding="utf-8",
    )
    (PUBLIC_DATA_DIR / "qsar_baseline_summary.json").write_text(
        json.dumps(benchmark_payload, indent=2),
        encoding="utf-8",
    )

    test_cls = cls_metrics["scaffold"]["test"]
    test_reg = reg_metrics["scaffold"]["test"]
    card = f"""# Model card — EGFR QSAR baseline

**Version:** 0.1.0-baseline  
**Status:** Baseline, not the final QSAR benchmark  
**Target:** EGFR wild type (`CHEMBL203`)  
**Endpoint:** pIC50  
**Dataset:** ChEMBL_37, 6,557 unique molecules after the S1 audit  
**Training date:** {datetime.now(timezone.utc).date().isoformat()}

## Intended use

Research use only. Prioritize molecules for further computational or
experimental investigation. Not a clinical or regulatory decision tool.

## Model

- **Classification:** logistic regression on Morgan 2048 bits + 12 RDKit
  descriptors, `class_weight="balanced"`, Platt calibration on the validation
  split.
- **Regression:** ridge regression on the same features; alpha selected on the
  validation split.
- **Primary split:** Murcko scaffold, 80/10/10.
- **Random split:** reported as an optimistic comparison.

## Measured performance (scaffold test set)

| Task | Metric | Value |
|---|---|---:|
| Classification | ROC-AUC | {test_cls["roc_auc"]:.3f} |
| Classification | PR-AUC | {test_cls["pr_auc"]:.3f} |
| Classification | Decision threshold | {test_cls["threshold"]:.3f} |
| Classification | MCC | {test_cls["mcc"]:.3f} |
| Classification | Specificity | {test_cls["specificity"]:.3f} |
| Classification | Brier | {test_cls["brier"]:.3f} |
| Classification | ECE | {test_cls["ece"]:.3f} |
| Regression | MAE (pIC50) | {test_reg["mae"]:.3f} |
| Regression | RMSE (pIC50) | {test_reg["rmse"]:.3f} |
| Regression | R² | {test_reg["r2"]:.3f} |
| Regression | Spearman | {test_reg["spearman"]:.3f} |

Classification prevalence in the test set: {test_cls["prevalence"]:.1%}.
Classification counts at the decision threshold: {test_cls["confusion_matrix"]}.
The decision threshold is selected on the validation split by maximizing
specificity subject to sensitivity ≥ 70%, then applied unchanged to the test
split. Specificity at that threshold is {test_cls["specificity"]:.1%} and recall
is {test_cls["recall"]:.1%}. Use the calibrated probability together with the
applicability domain rather than a hard threshold alone.

## Applicability domain

Maximum Morgan Tanimoto similarity to the classification training set. The
in-domain threshold is the 5th percentile of the training-set nearest-neighbour
similarity ({ad["in_domain_threshold"]:.3f}); the out-of-domain threshold is
the 1st percentile ({ad["out_domain_threshold"]:.3f}).

## Global explanation (linear SHAP)

The expected calibrated probability on the training distribution is
{base_probability:.3f}. Mean absolute SHAP values across the training set:

| Descriptor | Mean absolute SHAP |
|---|---:|
{chr(10).join(f"| {item['label']} | {item['mean_abs_shap']:.3f} |" for item in descriptor_importance[:6])}

Top Morgan bits: {", ".join(f"bit {item['bit']} ({item['mean_abs_shap']:.3f})" for item in bit_importance[:6])}.

Bit-to-substructure mapping and TreeSHAP for tree ensembles are scheduled for
S9.

## Limitations

- Ligand-based model; no protein structure, ATP concentration or binding mode.
- Assay heterogeneity is not fully controlled.
- Baseline linear models; tree ensembles and graph models are future work.
- Calibration is fitted on a single validation split; uncertainty should be
  interpreted with the applicability domain.
- The model is not a substitute for experimental validation.
"""
    CARD_PATH.write_text(card, encoding="utf-8")

    print("EGFR QSAR baseline trained")
    print("=" * 56)
    print(f"Molecules: {len(df):,} · descriptors: {len(DESCRIPTOR_SPECS)} · Morgan: {MORGAN_BITS}")
    print(f"Classification (scaffold test): ROC-AUC={test_cls['roc_auc']:.3f} "
          f"PR-AUC={test_cls['pr_auc']:.3f} MCC={test_cls['mcc']:.3f}")
    print(f"Regression (scaffold test): RMSE={test_reg['rmse']:.3f} "
          f"MAE={test_reg['mae']:.3f} R²={test_reg['r2']:.3f}")
    print(f"Model: {model_path}")
    print(f"Model card: {CARD_PATH}")
    print(f"Applicability domain: {ad['in_domain_threshold']:.3f} / {ad['out_domain_threshold']:.3f}")


if __name__ == "__main__":
    main()
