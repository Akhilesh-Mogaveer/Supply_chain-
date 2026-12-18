"""JSON serialization, pagination, and uniform response envelope utilities."""

from __future__ import annotations

import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple, TypeVar

import numpy as np
import pandas as pd

T = TypeVar("T")


def to_json_safe(value: Any) -> Any:
    """Recursively convert NumPy/Pandas/NetworkX-adjacent values into JSON-safe Python primitives."""
    if value is None or isinstance(value, (str, bytes)):
        return value
    if isinstance(value, (bool, np.bool_)):
        return bool(value)
    if isinstance(value, (int, np.integer)):
        return int(value)
    if isinstance(value, (float, np.floating)):
        fval = float(value)
        if math.isnan(fval) or math.isinf(fval):
            return None
        return fval
    if isinstance(value, Path):
        return str(value)
    if isinstance(value, dict):
        return {str(k): to_json_safe(v) for k, v in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [to_json_safe(v) for v in value]
    if pd.isna(value):
        return None
    return value


def dataframe_to_records(df: pd.DataFrame) -> List[Dict[str, Any]]:
    """Convert a DataFrame into a list of JSON-safe dictionaries."""
    if df.empty:
        return []
    raw_records = df.to_dict(orient="records")
    return [{str(k): to_json_safe(v) for k, v in row.items()} for row in raw_records]


def paginate_items(
    items: Sequence[T],
    page: int = 1,
    page_size: int = 50,
) -> Tuple[List[T], Dict[str, Any]]:
    """Slice a sequence for 1-based pagination and return pagination metadata."""
    total_items = len(items)
    total_pages = max(1, math.ceil(total_items / page_size)) if page_size > 0 else 1
    start = (page - 1) * page_size
    end = start + page_size
    sliced = list(items[start:end])
    meta = {
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total_items": total_items,
            "total_pages": total_pages,
            "has_next": page < total_pages,
            "has_prev": page > 1,
        }
    }
    return sliced, meta


def build_response(
    message: str,
    data: Any,
    meta: Optional[Dict[str, Any]] = None,
    success: bool = True,
) -> Dict[str, Any]:
    """Construct the standard SCCS API response envelope."""
    return {
        "success": success,
        "message": message,
        "data": to_json_safe(data),
        "meta": to_json_safe(meta or {}),
    }
