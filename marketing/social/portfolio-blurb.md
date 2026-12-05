# Portfolio blurbs

## 25 words

End-to-end AI drug discovery platform for EGFR: scaffold-validated QSAR, five
ADMET endpoints, conformal uncertainty, TreeSHAP explanations and browser-local
ONNX inference.

## 50 words

An end-to-end molecular intelligence platform built around EGFR. It combines a
curated ChEMBL dataset, scaffold-aware QSAR, five ADMET endpoints, conformal
uncertainty, TreeSHAP explanations and multi-criteria ranking in a TypeScript
application where all inference runs locally in the browser.

## 100 words

Molecular Intelligence Platform is a full-stack AI drug discovery workspace built
around one target and one endpoint: EGFR wild type, IC50 → pIC50. Starting from a
strict ChEMBL_37 audit (6,557 molecules, 2,432 scaffolds), it benchmarks six QSAR
models on a Murcko scaffold split, adds five ADMET endpoints on official TDC
splits, and exposes applicability domain, conformal uncertainty and TreeSHAP
explanations. The deployed Next.js/TypeScript app runs XGBoost, LightGBM and five
ADMET models through ONNX Runtime Web, with RDKit.js for chemistry. No Python
server, no molecule upload. Research use only.

## 250 words

**Molecular Intelligence Platform — from structure to decision.**

Most molecular machine-learning projects end with a notebook and an optimistic
random split. This project follows the evidence all the way to a usable product.

The case study is EGFR wild type (CHEMBL203). A strict ChEMBL_37 audit defines a
frozen dataset: 6,557 unique molecules, 2,432 Murcko scaffolds, 807 biochemical
assays and 643 documents. Six QSAR models are benchmarked on a scaffold split,
with random and external-drug views reported separately. The deployed XGBoost
classifier reaches 0.937 ROC-AUC and 0.635 MCC; the deployed LightGBM regressor
reaches 0.917 RMSE and 0.518 R². Five ADMET endpoints — solubility, Caco-2,
CYP3A4, hERG and Ames — are trained on official TDC splits with deduplication and
leakage checks.

The platform makes uncertainty visible: applicability-domain flags, split-conformal
prediction intervals, conformal classification sets and calibrated probabilities.
Global TreeSHAP explains the deployed XGBoost model; local QSAR contributions use
a linear surrogate and are explicitly labelled as such. A multi-criteria ranking
workspace combines activity, ADMET, drug-like properties and confidence with
configurable weights, hard filters, stability analysis and HTML/CSV export.

The entire runtime is Next.js, React and TypeScript. RDKit.js computes descriptors
and fingerprints; ONNX Runtime Web runs every model locally. There is no Python
inference server and no molecule upload. The project ships with model cards, data
cards, a scientific report, unit tests, CI, Docker and a Vercel-compatible build.

Research use only: predictions are hypotheses, not experimental or clinical
evidence.

## One-line CV entry

Built an end-to-end EGFR drug-discovery platform (ChEMBL, scaffold QSAR, five
ADMET endpoints, conformal uncertainty, TreeSHAP, browser-local ONNX) in
Next.js/TypeScript with a reproducible Python research pipeline.
