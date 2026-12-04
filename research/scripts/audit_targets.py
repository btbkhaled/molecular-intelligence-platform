#!/usr/bin/env python3
"""Run a reproducible ChEMBL audit for QSAR target selection."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

RESEARCH_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RESEARCH_ROOT / "src"))

from mid_research.audit.target_audit import print_summary, run_audit  # noqa: E402

TARGETS = {
    "CHEMBL203": ("EGFR", "Epidermal growth factor receptor"),
    "CHEMBL220": ("AChE", "Acetylcholinesterase"),
    "CHEMBL243": ("HIV-1 protease", "Human immunodeficiency virus type 1 protease"),
}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--target",
        default="CHEMBL203",
        choices=sorted(TARGETS),
        help="ChEMBL target identifier (default: CHEMBL203)",
    )
    parser.add_argument(
        "--standard-type",
        default="IC50",
        help="ChEMBL standard activity type (default: IC50)",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=RESEARCH_ROOT / "artifacts" / "audit",
        help="Directory for audit artifacts",
    )
    args = parser.parse_args()

    short_name, target_name = TARGETS[args.target]
    output = args.output / short_name.lower()
    summary = run_audit(
        args.target,
        target_name,
        standard_type=args.standard_type,
        output_dir=output,
    )
    print_summary(summary)
    print(f"Artifacts: {output}")


if __name__ == "__main__":
    main()
