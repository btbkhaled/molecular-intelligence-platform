"""Minimal, auditable ChEMBL API client.

The client is intentionally boring: explicit pagination, retries, timeouts and
no hidden transformations. Every audit artifact records the ChEMBL release and
the query parameters used to produce it.
"""

from __future__ import annotations

import time
from collections.abc import Iterator
from typing import Any

import requests

CHEMBL_BASE_URL = "https://www.ebi.ac.uk/chembl/api/data"
USER_AGENT = (
    "molecular-intelligence-research/0.1 "
    "(offline research pipeline; https://github.com/rdkit/rdkit)"
)


class ChEMBLError(RuntimeError):
    """Raised when the ChEMBL API cannot fulfil a request."""


def _request_json(
    endpoint: str,
    params: dict[str, Any] | None = None,
    *,
    timeout: int = 60,
    retries: int = 3,
    backoff: float = 1.5,
) -> dict[str, Any]:
    url = f"{CHEMBL_BASE_URL}/{endpoint}"
    last_error: Exception | None = None

    for attempt in range(retries):
        try:
            response = requests.get(
                url,
                params=params,
                headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
                timeout=timeout,
            )
            response.raise_for_status()
            return response.json()
        except (requests.RequestException, ValueError) as exc:
            last_error = exc
            if attempt == retries - 1:
                break
            time.sleep(backoff**attempt)

    raise ChEMBLError(f"ChEMBL request failed: {url} ({last_error})") from last_error


def get_status() -> dict[str, Any]:
    """Return the ChEMBL release metadata."""
    return _request_json("status.json")


def iter_collection(
    endpoint: str,
    params: dict[str, Any] | None = None,
    *,
    page_size: int = 1000,
    max_pages: int | None = None,
) -> Iterator[dict[str, Any]]:
    """Iterate a paginated ChEMBL collection.

    ``endpoint`` is the singular collection key used by the API, for example
    ``"activity"`` (response key: ``activities``) or ``"assay"`` (``assays``).
    """
    offset = 0
    pages = 0

    while True:
        payload = _request_json(
            f"{endpoint}.json",
            {
                **(params or {}),
                "limit": page_size,
                "offset": offset,
            },
        )

        collection_key = payload.get("page_meta", {}).get("collection")
        if not collection_key:
            # ChEMBL uses plural keys; derive the common ones explicitly.
            collection_key = {
                "activity": "activities",
                "assay": "assays",
                "molecule": "molecules",
                "target": "targets",
                "document": "documents",
            }.get(endpoint, f"{endpoint}s")

        items = payload.get(collection_key, [])
        yield from items

        pages += 1
        total = int(payload.get("page_meta", {}).get("total_count", 0))
        offset += page_size

        if offset >= total:
            break
        if max_pages is not None and pages >= max_pages:
            break


def fetch_activities(
    target_chembl_id: str,
    *,
    standard_type: str = "IC50",
    page_size: int = 1000,
) -> list[dict[str, Any]]:
    """Fetch all activities for a target with a pChEMBL value."""
    return list(
        iter_collection(
            "activity",
            {
                "target_chembl_id": target_chembl_id,
                "standard_type": standard_type,
                "pchembl_value__isnull": "false",
            },
            page_size=page_size,
        )
    )


def fetch_assays(
    target_chembl_id: str,
    *,
    page_size: int = 1000,
) -> list[dict[str, Any]]:
    """Fetch assay metadata for a target (used for confidence scores)."""
    return list(
        iter_collection(
            "assay",
            {"target_chembl_id": target_chembl_id},
            page_size=page_size,
        )
    )
