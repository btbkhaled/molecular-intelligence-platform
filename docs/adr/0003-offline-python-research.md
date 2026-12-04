# ADR-003 — Offline Python research pipeline

**Status:** accepted

## Context

Training QSAR and ADMET models requires RDKit, scikit-learn, XGBoost,
LightGBM, SHAP and reproducible dataset processing. Reimplementing this stack
in TypeScript would weaken the science and the benchmark credibility.

## Decision

Keep a separate, non-deployed Python research pipeline in `research/`. It
produces ONNX models, feature specifications, applicability-domain data,
benchmark JSON and model cards. The web application consumes only those
artifacts.

## Consequences

- The repository contains Python, but the deployed app does not.
- The research environment is pinned with `uv.lock`.
- Model releases require an export step and parity tests.
- The scientific pipeline remains reproducible and auditable.
