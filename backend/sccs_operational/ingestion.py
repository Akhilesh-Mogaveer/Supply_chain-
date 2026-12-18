"""
Reusable CSV and Excel ingestion and quality profiling utilities for SCCS Operational Phase O1.

Preserves every raw source row without silent filtering; logs missing required columns,
duplicates, missing values, unknown company/source references, invalid units/dates, and
scenario-vs-verified dataset contamination.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Set, Type

import pandas as pd
from pydantic import BaseModel, ValidationError

from sccs_operational.registry import SourceRegistry


@dataclass
class TableIngestionReport:
    """Structured quality and validation summary for one ingested table."""

    table_name: str
    file_path: str
    raw_row_count: int
    valid_row_count: int
    duplicate_id_count: int
    duplicate_ids: List[str] = field(default_factory=list)
    missing_required_columns: List[str] = field(default_factory=list)
    null_counts_by_column: Dict[str, int] = field(default_factory=dict)
    unknown_company_refs: List[str] = field(default_factory=list)
    unknown_source_refs: List[str] = field(default_factory=list)
    scenario_contamination_errors: List[str] = field(default_factory=list)
    validation_errors: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "table_name": self.table_name,
            "file_path": self.file_path,
            "raw_row_count": self.raw_row_count,
            "valid_row_count": self.valid_row_count,
            "duplicate_id_count": self.duplicate_id_count,
            "duplicate_ids": self.duplicate_ids,
            "missing_required_columns": self.missing_required_columns,
            "null_counts_by_column": self.null_counts_by_column,
            "unknown_company_refs": self.unknown_company_refs,
            "unknown_source_refs": self.unknown_source_refs,
            "scenario_contamination_errors": self.scenario_contamination_errors,
            "validation_errors": self.validation_errors,
        }


def _clean_cell(val: Any) -> Any:
    """Normalize NaN / empty strings to None while preserving raw string values."""
    if val is None:
        return None
    if isinstance(val, float) and math.isnan(val):
        return None
    if pd.isna(val):
        return None
    if isinstance(val, str):
        stripped = val.strip()
        return stripped if stripped else None
    return val


def load_tabular_dataframe(file_path: Path, sheet_name: Optional[str | int] = 0) -> pd.DataFrame:
    """Load a CSV or Excel workbook without dropping raw rows."""
    if not file_path.exists():
        raise FileNotFoundError(f"Operational input file not found: {file_path}")
    suffix = file_path.suffix.lower()
    if suffix == ".csv":
        return pd.read_csv(file_path, dtype=str, keep_default_na=False, na_values=[""])
    if suffix in {".xlsx", ".xlsm", ".xls"}:
        return pd.read_excel(file_path, sheet_name=sheet_name, dtype=str, keep_default_na=False, na_values=[""])
    raise ValueError(f"Unsupported tabular format '{suffix}' for {file_path}. Expected CSV or Excel.")


def ingest_operational_table(
    table_name: str,
    file_path: Path,
    model_cls: Type[BaseModel],
    primary_key: str,
    required_columns: Sequence[str],
    company_ref_fields: Sequence[str] = (),
    known_company_ids: Optional[Set[str]] = None,
    source_registry: Optional[SourceRegistry] = None,
    is_scenario_dataset: bool = False,
    sheet_name: Optional[str | int] = 0,
) -> tuple[List[dict], List[BaseModel], TableIngestionReport]:
    """
    Ingest a CSV/Excel file, validate against `model_cls`, preserve all raw records,
    and report duplicates, nulls, broken foreign keys, and scenario-separation violations.
    """
    df = load_tabular_dataframe(file_path, sheet_name=sheet_name)
    normalized_cols = {str(col).strip(): col for col in df.columns}
    df = df.rename(columns={orig: str(orig).strip() for orig in df.columns})

    missing_cols = [col for col in required_columns if col not in normalized_cols]
    null_counts = {str(col): int(df[col].isna().sum()) for col in df.columns}

    raw_records: List[dict] = []
    valid_models: List[BaseModel] = []
    seen_ids: Set[str] = set()
    duplicate_ids: List[str] = []
    unknown_companies: List[str] = []
    unknown_sources: List[str] = []
    scenario_errors: List[str] = []
    validation_errors: List[str] = []

    if missing_cols:
        validation_errors.append(f"Missing required columns: {', '.join(missing_cols)}")

    for idx, series in df.iterrows():
        raw_row = {str(col): _clean_cell(series[col]) for col in df.columns}
        raw_records.append(raw_row)
        if missing_cols:
            continue

        # Convert numeric fields safely from string where Pydantic expects float/int
        try:
            model = model_cls(**raw_row)
        except ValidationError as exc:
            validation_errors.append(f"Row {idx}: {exc}")
            continue

        pk_val = str(getattr(model, primary_key))
        if pk_val in seen_ids:
            duplicate_ids.append(pk_val)
            validation_errors.append(f"Row {idx}: duplicate primary key '{pk_val}'.")
        else:
            seen_ids.add(pk_val)

        if known_company_ids is not None:
            for ref_field in company_ref_fields:
                ref_val = getattr(model, ref_field, None)
                if ref_val is not None and ref_val not in known_company_ids:
                    unknown_companies.append(f"{ref_field}={ref_val}")
                    validation_errors.append(
                        f"Row {idx}: unknown company reference '{ref_field}={ref_val}'."
                    )

        src_id = getattr(model, "source_id", None)
        if source_registry is not None and src_id is not None:
            if not source_registry.contains(src_id):
                unknown_sources.append(src_id)
                validation_errors.append(f"Row {idx}: unregistered source_id '{src_id}'.")

        ev_status = getattr(model, "evidence_status", None)
        meas_status = getattr(model, "measurement_status", None)
        if is_scenario_dataset:
            if ev_status in {"verified", "disclosed"} or meas_status in {"verified", "disclosed"}:
                msg = f"Row {idx} ({pk_val}): scenario dataset cannot carry status '{ev_status or meas_status}'."
                scenario_errors.append(msg)
                validation_errors.append(msg)
        else:
            if ev_status == "scenario-only" or meas_status == "scenario":
                msg = f"Row {idx} ({pk_val}): scenario record is not allowed inside processed real dataset."
                scenario_errors.append(msg)
                validation_errors.append(msg)

        valid_models.append(model)

    report = TableIngestionReport(
        table_name=table_name,
        file_path=str(file_path),
        raw_row_count=len(raw_records),
        valid_row_count=len(valid_models),
        duplicate_id_count=len(duplicate_ids),
        duplicate_ids=sorted(set(duplicate_ids)),
        missing_required_columns=missing_cols,
        null_counts_by_column=null_counts,
        unknown_company_refs=sorted(set(unknown_companies)),
        unknown_source_refs=sorted(set(unknown_sources)),
        scenario_contamination_errors=scenario_errors,
        validation_errors=validation_errors,
    )
    return raw_records, valid_models, report


def export_models_to_csv(
    models: Iterable[BaseModel],
    output_path: Path,
    model_cls: Optional[Type[BaseModel]] = None,
) -> Path:
    """Serialize Pydantic operational records deterministically to CSV, preserving headers when empty."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    rows = [m.model_dump(mode="json") for m in models]
    if rows:
        columns = list(rows[0].keys())
    elif model_cls is not None:
        columns = list(model_cls.model_fields.keys())
    else:
        columns = []
    df = pd.DataFrame(rows, columns=columns)
    df.to_csv(output_path, index=False)
    return output_path
