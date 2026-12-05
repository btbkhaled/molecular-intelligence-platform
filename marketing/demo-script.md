# 90-second demo script

**Goal:** show scientific depth, product polish and browser-local inference
without reading slides.

**Setup:** `pnpm dev` (or the Vercel URL), desktop viewport, dark theme, sound off.
Pre-open the landing page.

---

## 0:00–0:10 — Hook

**Screen:** landing page, hero.

**Say:**
> “This is an end-to-end AI drug discovery platform built around one target:
> EGFR. The interesting part is not the model — it is everything around it:
> the audit, the validation, the uncertainty and the product.”

---

## 0:10–0:25 — Molecule Explorer

**Click:** *Open Molecule Explorer*.

**Say:**
> “Every analysis starts with chemistry, not a prediction. RDKit.js validates the
> structure, keeps the parent fragment, computes descriptors and renders the
> molecule locally. Nothing is uploaded.”

**Point at:** canonical SMILES, Lipinski/Veber checks, export JSON.

---

## 0:25–0:45 — QSAR Engine

**Click:** *QSAR prediction* from the result card (or open `/qsar`).

**Say:**
> “The deployed model is XGBoost plus LightGBM through ONNX Runtime Web. For
> gefitinib: pIC50 7.58, 89% active probability, in-domain with max Tanimoto
> 0.857. The 90% conformal interval is 6.17 to 8.99 — wide, because scaffold
> generalization is hard. The page says that instead of hiding it.”

**Point at:** applicability domain, conformal interval, scaffold test metrics.

---

## 0:45–1:00 — ADMET Engine

**Click:** *ADMET* in the sidebar, then *Predict ADMET profile* (gefitinib is
pre-filled).

**Say:**
> “Five endpoints — solubility, Caco-2, CYP3A4, hERG and Ames — each with its own
> training set, calibration, applicability domain and conformal interval. hERG is
> deliberately framed as a liability flag, not a safety assessment.”

---

## 1:00–1:15 — Ranking

**Click:** *Candidate Ranking*.

**Say:**
> “The ranking workspace combines four visible dimensions: activity, ADMET,
> properties and confidence. I can change the weights, apply hard filters, and
> see a stability range under ±20% activity-weight perturbation. Excluded
> molecules stay in the table with their reasons.”

**Click:** *HTML report* — show the downloaded artifact briefly.

---

## 1:15–1:25 — Evidence

**Click:** *Benchmarks*.

**Say:**
> “Every number comes from a reproducible artifact: six QSAR models on a Murcko
> scaffold split, five ADMET endpoints on official TDC splits, and an external
> drug holdout. Mobocertinib is under-predicted by 3.27 pIC50 — that failure is
> documented, not removed.”

---

## 1:25–1:30 — Close

**Click:** *Methodology* or scroll to the disclaimer.

**Say:**
> “Research use only. The platform is designed to make hypotheses and their limits
> visible — not to pretend a model is a clinical decision.”

---

## Backup answers

**Why not a GNN?**
> “The benchmark is a fair comparison on identical splits, not a complexity
> contest. XGBoost with Morgan fingerprints is strong, small and deployable. A GNN
> is a legitimate v2 experiment, but it would need the same scaffold and external
> discipline.”

**Why is the interval so wide?**
> “Because the model is being honest. Scaffold splits remove close analogues; a
> ±1.41 pIC50 interval at 90% coverage reflects that.”

**Why deploy LightGBM instead of the best Random Forest?**
> “The RF ONNX is 74 MB. LightGBM is 677 KB with RMSE 0.917 vs 0.901 — a
> deliberate payload/accuracy trade-off, documented in the model card.”

**Is any of this a safety claim?**
> “No. ADMET outputs are research flags. hERG has 131 test molecules and is
> presented as data-limited. Nothing here is a regulatory or clinical output.”
