# X / Twitter thread

**Suggested image:** `marketing/assets/social-card.png` for post 1, then one
screenshot per feature post.

---

**1/9**

Most molecular ML demos stop at a notebook and a random split.

I built the rest: ChEMBL audit → scaffold benchmark → conformal uncertainty →
TreeSHAP → ranking → a TypeScript app where every prediction runs in the browser.

Molecular Intelligence Platform 🧬

---

**2/9**

The target: EGFR wild type (CHEMBL203).

After a strict ChEMBL_37 audit:
• 6,557 unique molecules
• 2,432 Murcko scaffolds
• 807 biochemical assays
• 643 documents

One target. One endpoint. A frozen dataset definition.

---

**3/9**

Primary validation = Murcko scaffold split.

XGBoost classifier:
• ROC-AUC 0.937
• MCC 0.635
• recall 0.826
• specificity 0.935

Random-split R² for the regressor was 0.725. Scaffold R² was 0.535.

That gap is why random splits are not the headline.

---

**4/9**

Five ADMET endpoints on official TDC splits:

• Solubility RMSE 1.007 / R² 0.813
• Caco-2 RMSE 0.425 / R² 0.716
• CYP3A4 ROC-AUC 0.899 / MCC 0.635
• hERG ROC-AUC 0.773 / MCC 0.560
• Ames ROC-AUC 0.910 / MCC 0.659

hERG is small. It is a flag, not a safety verdict.

---

**5/9**

A prediction without uncertainty is a false promise.

Split-conformal prediction gives:
• 90% QSAR pIC50 intervals (±1.41)
• conformal classification sets
• endpoint-specific ADMET intervals

Applicability domain flags every molecule as in-domain, borderline or out-of-domain.

---

**6/9**

The deployed models run locally:

• XGBoost classifier — 342 KB ONNX
• LightGBM regressor — 677 KB ONNX
• 5 ADMET models — ~3.4 MB total
• RDKit.js WASM for descriptors and fingerprints

No Python inference server. No molecule upload.

---

**7/9**

The external holdout is deliberately uncomfortable:

Mobocertinib observed 10.65 pIC50 → predicted 7.38 (−3.27).
Osimertinib 7.60 → 7.60.
Gefitinib 7.69 → 7.64.

A ligand-based model cannot extrapolate to an activity extreme outside its training range. Report the failure.

---

**8/9**

Explainability is part of the UI:

• Global TreeSHAP base value 1.65 log-odds
• Top descriptors: cLogP, TPSA, Fraction Csp3
• Morgan-bit importance, with bit-to-substructure mapping labelled as future work
• Local QSAR contributions use a linear surrogate — and say so

---

**9/9**

The product surface:

• Molecule Explorer
• Similarity Search
• Library Import
• QSAR Engine
• ADMET Engine
• Explainability
• Candidate Ranking
• Benchmark Center
• Report Center
• Methodology

All screenshots and the scientific report are in the repo.

Research use only.

---

**Alt text for the social card:** Dark launch card for the Molecular Intelligence
Platform. Headline: “Molecular intelligence, from structure to decision.”
Metrics: 6,557 curated molecules, 0.937 scaffold ROC-AUC, 5 ADMET endpoints,
100% browser-local inference.
