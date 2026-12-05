# LinkedIn launch post

**Suggested image:** `marketing/assets/social-card.png` (1200×630) or a carousel
using the gallery order: landing → QSAR → ADMET → ranking → benchmarks.

---

Most drug-discovery ML demos stop at a notebook and an optimistic random split.

I wanted to build the part that comes after: the audit, the benchmark, the
uncertainty, the product — and ship it as something a scientist can actually
use.

**Molecular Intelligence Platform** is an end-to-end, browser-local AI drug
discovery workspace built around EGFR (CHEMBL203).

What is inside:

→ 6,557 curated molecules / 2,432 Murcko scaffolds from ChEMBL_37
→ XGBoost classifier at 0.937 ROC-AUC and 0.635 MCC on a scaffold split
→ Five ADMET endpoints trained on official TDC splits
→ Conformal intervals and classification sets for uncertainty
→ Global TreeSHAP for the deployed classifier
→ A ranking workspace with configurable weights, hard filters and HTML/CSV export
→ RDKit.js + ONNX Runtime Web — every prediction runs in the browser

The result that matters most is not the best number. It is the external holdout:
six approved EGFR inhibitors, with mobocertinib under-predicted by 3.27 pIC50.
A ligand-based model cannot recover an activity extreme outside its training
range. Reporting that failure is part of the engineering.

Three lessons I would carry into a real discovery team:

1. **Scaffold splits are non-negotiable.** Random-split R² was 0.725; the
   scaffold estimate was 0.535. The gap is the story.
2. **Uncertainty is a product feature.** A prediction without an applicability
   domain and a conformal interval invites false confidence.
3. **The smallest deployable model can be the right one.** Random Forest was the
   best regressor but its ONNX was 74 MB; LightGBM at 677 KB was deployed with a
   documented trade-off.

Stack: Next.js · React · TypeScript · RDKit.js · ONNX Runtime Web · Python
research pipeline · Docker · GitHub Actions.

Research use only — predictions are hypotheses, not experimental or clinical
evidence.

Happy to walk through the validation protocol or the ONNX export path.

#DrugDiscovery #Cheminformatics #MachineLearning #QSAR #ADMET #ExplainableAI
#NextJS #TypeScript #ONNX #ComputationalChemistry
