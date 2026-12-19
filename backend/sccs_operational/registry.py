"""Source Registry management, license validation, and attribution reporting."""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, Iterable, List

import pandas as pd
from pydantic import ValidationError

from sccs_operational.schemas import SourceRegistryEntry


@dataclass
class SourceRegistryValidationResult:
    """Validation outcome for a collection of source registry records."""

    valid_entries: Dict[str, SourceRegistryEntry]
    duplicate_source_ids: List[str]
    errors: List[str]


class SourceRegistry:
    """Validated in-memory catalog of approved public, candidate, and scenario data sources."""

    def __init__(self, entries: Iterable[SourceRegistryEntry] = ()) -> None:
        self._entries: Dict[str, SourceRegistryEntry] = {}
        self.duplicates: List[str] = []
        for entry in entries:
            if entry.source_id in self._entries:
                self.duplicates.append(entry.source_id)
                continue
            self._entries[entry.source_id] = entry

    @classmethod
    def from_raw_records(cls, rows: Iterable[dict]) -> SourceRegistryValidationResult:
        """Parse and validate raw dictionary rows into `SourceRegistryEntry` models."""
        entries: Dict[str, SourceRegistryEntry] = {}
        duplicates: List[str] = []
        errors: List[str] = []

        for idx, row in enumerate(rows):
            cleaned = {
                k: (
                    None
                    if v is None
                    or (isinstance(v, float) and math.isnan(v))
                    or pd.isna(v)
                    or (isinstance(v, str) and not v.strip())
                    else v
                )
                for k, v in row.items()
            }
            try:
                model = SourceRegistryEntry(**cleaned)
            except ValidationError as exc:
                errors.append(f"Row {idx}: {exc}")
                continue
            if model.source_id in entries:
                duplicates.append(model.source_id)
                errors.append(f"Row {idx}: duplicate source_id '{model.source_id}'.")
                continue
            entries[model.source_id] = model

        return SourceRegistryValidationResult(
            valid_entries=entries,
            duplicate_source_ids=duplicates,
            errors=errors,
        )

    def get(self, source_id: str) -> SourceRegistryEntry | None:
        return self._entries.get(source_id.strip().lower())

    def contains(self, source_id: str) -> bool:
        return source_id.strip().lower() in self._entries

    def entries(self) -> List[SourceRegistryEntry]:
        return list(self._entries.values())

    def license_summary(self) -> List[dict]:
        """Return license and attribution ledger for coverage reporting."""
        return [
            {
                "source_id": e.source_id,
                "source_name": e.source_name,
                "publisher": e.publisher,
                "source_url": e.source_url,
                "license": e.license,
                "access_method": e.access_method,
                "retrieval_date": e.retrieval_date,
                "dataset_version": e.dataset_version,
                "usage_restrictions": e.usage_restrictions,
                "attribution_requirements": e.attribution_requirements,
                "access_status": e.access_status,
            }
            for e in self._entries.values()
        ]
