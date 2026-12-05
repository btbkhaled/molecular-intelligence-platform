# Limitations

## Scientific

- **Ligand-based QSAR.** The model does not see the protein structure, binding
  mode, ATP concentration or covalent mechanism. It cannot establish causality.
- **Assay heterogeneity.** ChEMBL IC50 values aggregate different constructs,
  substrates, temperatures and protocols. ATP concentration is inconsistently
  reported for kinase assays.
- **Chemotype dominance.** A few scaffolds account for a large fraction of the
  EGFR dataset. Random splits are optimistic; scaffold splits are mandatory.
- **Class imbalance.** At the frozen thresholds (active pIC50 ≥ 6.0, inactive
  ≤ 5.5), the dataset contains 5,073 active and 1,000 inactive molecules.
  Accuracy is not an acceptable headline metric.
- **Replicate disagreement.** 176 molecules have an IQR > 1 log unit across
  measurements. Median aggregation reduces noise but cannot eliminate it.
- **External test size.** Six approved drugs form a case study, not a precise
  estimate of prospective generalization.
- **ADMET coverage.** Five endpoints are live (solubility, Caco-2, CYP3A4,
  hERG, Ames). Excretion/clearance is not yet modeled. Absence of a prediction
  is not evidence of safety.
- **Small ADMET datasets.** hERG has 644 molecules after cleaning and 131 test
  molecules; Caco-2 has 182 test molecules. Their metrics carry small-data
  uncertainty.
- **ADMET labels are heterogeneous.** TDC endpoints aggregate different assays
  and experimental conditions. A predicted probability is not a regulatory
  safety assessment.

## Technical

- Browser inference is bounded by device memory and model artifact size.
- RDKit.js and Python RDKit must produce parity-compatible features; this is
  tested before release.
- ONNX conversion can change numerical outputs; parity tests are required.
- Global TreeSHAP is computed offline for the deployed XGBoost model. Local
  TreeSHAP in TypeScript is still pending; local contributions currently use
  the linear baseline as a surrogate.
- Fingerprint-bit-to-substructure mapping is not yet implemented.
- The application does not yet persist analyses or support multi-user projects.

## Ethical and regulatory

- The platform is **research use only**. It is not a medical device and must
  not be used for clinical, regulatory or treatment decisions.
- A model probability is not a clinical probability of success.
- Predicted molecules require experimental validation before any biological
  claim.
- Data licenses must be respected when redistributing datasets or reports.

## What the platform will not claim

- That a predicted active molecule is a drug or a clinical candidate.
- That an ADMET prediction establishes safety.
- That a docking score proves binding.
- That a single composite ranking is a decision.
