"""Unit tests for backend configuration, path resolution, caching, and JSON sanitization."""

from __future__ import annotations

import math
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[2]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

import numpy as np
import pandas as pd

from app.core.config import Settings, get_backend_root, get_repo_root
from app.core.dependencies import EngineRegistry
from app.utils.path_utils import (
    resolve_processed_dataset_paths,
    resolve_raw_dataset_paths,
)
from app.utils.response_utils import dataframe_to_records, paginate_items, to_json_safe
from sccs.utils.paths import get_project_root


def test_cross_platform_path_resolution():
    """Verify SCCS and backend path resolvers find repo root, raw data, and processed data."""
    repo_root = get_repo_root()
    backend_root = get_backend_root()

    assert get_project_root() == repo_root
    assert backend_root == repo_root / "backend"
    assert (repo_root / "data" / "processed" / "clean_companies.csv").is_file()

    settings = Settings()
    comp_p, rel_p = resolve_processed_dataset_paths(settings)
    raw_c, raw_r = resolve_raw_dataset_paths(settings)
    assert comp_p.is_file() and rel_p.is_file()
    assert raw_c.is_file() and raw_r.is_file()


def test_cors_wildcard_credentials_safety():
    """Never allow wildcard origin alongside allow_credentials=True."""
    settings = Settings(CORS_ORIGINS=["*"], CORS_ALLOW_CREDENTIALS=True)
    assert settings.effective_cors_allow_credentials is False

    explicit_settings = Settings(
        CORS_ORIGINS="http://localhost:3000,http://localhost:5173",
        CORS_ALLOW_CREDENTIALS=True,
    )
    assert explicit_settings.CORS_ORIGINS == ["http://localhost:3000", "http://localhost:5173"]
    assert explicit_settings.effective_cors_allow_credentials is True


def test_json_safe_and_pagination_utilities():
    """Verify NumPy scalars, NaN/Inf, sets, Paths, and DataFrames convert cleanly to JSON."""
    payload = {
        "int": np.int64(42),
        "flt": np.float64(3.14),
        "nan": float("nan"),
        "inf": math.inf,
        "flag": np.bool_(True),
        "path": Path("a/b"),
        "tags": {"x"},
    }
    safe = to_json_safe(payload)
    assert safe["int"] == 42 and type(safe["int"]) is int
    assert safe["flt"] == 3.14 and type(safe["flt"]) is float
    assert safe["nan"] is None
    assert safe["inf"] is None
    assert safe["flag"] is True and type(safe["flag"]) is bool
    assert safe["tags"] == ["x"]

    df = pd.DataFrame([{"a": np.int64(1), "b": float("nan")}])
    assert dataframe_to_records(df) == [{"a": 1, "b": None}]

    sliced, meta = paginate_items([1, 2, 3, 4, 5], page=2, page_size=2)
    assert sliced == [3, 4]
    assert meta["pagination"] == {
        "page": 2,
        "page_size": 2,
        "total_items": 5,
        "total_pages": 3,
        "has_next": True,
        "has_prev": True,
    }


def test_cache_invalidation_on_file_change(tmp_path: Path):
    """Verify signature-based cache automatically invalidates when a backing CSV file updates."""
    results_dir = tmp_path / "results"
    val_dir = results_dir / "validation"
    val_dir.mkdir(parents=True)
    csv_file = val_dir / "sample.csv"
    csv_file.write_text("col\n1\n", encoding="utf-8")

    registry = EngineRegistry(Settings(RESULTS_DIR=results_dir))
    df1 = registry.load_csv_cached("test:sample", csv_file)
    assert df1 is not None and df1["col"].tolist() == [1]

    # Overwrite with different content size & timestamp
    csv_file.write_text("col\n10\n20\n", encoding="utf-8")
    df2 = registry.load_csv_cached("test:sample", csv_file)
    assert df2 is not None and df2["col"].tolist() == [10, 20]
