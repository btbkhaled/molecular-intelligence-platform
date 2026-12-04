"""Molecular processing helpers for the offline audit pipeline."""

from __future__ import annotations

from typing import Any

from rdkit import Chem, RDLogger
from rdkit.Chem import Descriptors, rdMolDescriptors
from rdkit.Chem.MolStandardize import rdMolStandardize
from rdkit.Chem.Scaffolds import MurckoScaffold

RDLogger.DisableLog("rdApp.*")


def analyze_smiles(smiles: str | None) -> dict[str, Any]:
    """Parse and characterize a SMILES string.

    The audit keeps both the raw canonical structure and the parent structure
    (largest fragment). Deduplication uses the parent InChIKey, which avoids
    counting salts and counter-ions as separate compounds.
    """
    if not smiles or not isinstance(smiles, str):
        return {"valid": False, "error": "missing SMILES"}

    mol = Chem.MolFromSmiles(smiles)
    if mol is None:
        return {"valid": False, "error": "RDKit could not parse SMILES"}

    try:
        parent = rdMolStandardize.FragmentParent(mol)
    except Exception:
        parent = mol

    # FragmentParent can return a molecule whose ring information has not been
    # initialized; ring descriptors require an explicit SSSR perception.
    Chem.GetSymmSSSR(parent)

    try:
        inchi_key = Chem.MolToInchiKey(parent)
    except Exception:
        inchi_key = ""

    try:
        scaffold = MurckoScaffold.MurckoScaffoldSmiles(mol=parent, includeChirality=False)
    except Exception:
        scaffold = ""

    return {
        "valid": True,
        "raw_canonical_smiles": Chem.MolToSmiles(mol),
        "raw_inchi_key": Chem.MolToInchiKey(mol),
        "canonical_smiles": Chem.MolToSmiles(parent),
        "inchi_key": inchi_key,
        "murcko_scaffold": scaffold,
        "molecular_weight": float(Descriptors.MolWt(parent)),
        "heavy_atoms": int(parent.GetNumHeavyAtoms()),
        "num_rings": int(rdMolDescriptors.CalcNumRings(parent)),
        "num_aromatic_rings": int(rdMolDescriptors.CalcNumAromaticRings(parent)),
        "fraction_csp3": float(rdMolDescriptors.CalcFractionCSP3(parent)),
    }
