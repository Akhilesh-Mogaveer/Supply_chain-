"""Cross-platform path and cache-signature utilities for the SCCS backend."""

from __future__ import annotations

from pathlib import Path
from typing import Iterable, Optional, Tuple

from app.core.config import Settings
from app.core.exceptions import ResourceDataUnavailableError


def resolve_processed_dataset_paths(settings: Settings) -> Tuple[Path, Path]:
    """Locate processed company and relationship CSV files under `data/processed/`."""
    proc_dir = settings.resolved_data_dir / "processed"
    comp_path = proc_dir / "clean_companies.csv"
    rel_path = proc_dir / "clean_relations.csv"
    if not comp_path.is_file() or not rel_path.is_file():
        raise ResourceDataUnavailableError(
            "Required processed supply-chain datasets are unavailable."
        )
    return comp_path, rel_path


def resolve_raw_dataset_paths(settings: Settings) -> Tuple[Path, Path]:
    """Locate raw Sectivia dataset CSV files under `data/raw/`."""
    raw_dir = settings.resolved_data_dir / "raw"
    comp_path = raw_dir / "sectivia-companies.csv"
    rel_path = raw_dir / "sectivia-relations.csv"
    if not comp_path.is_file() or not rel_path.is_file():
        raise ResourceDataUnavailableError(
            "Required raw Sectivia datasets are unavailable."
        )
    return comp_path, rel_path


def resolve_results_file(settings: Settings, subdir: str, filename: str) -> Path:
    """Return path to a specific file under `results/<subdir>/<filename>` without mutating disk."""
    return settings.resolved_results_dir / subdir / filename


def compute_files_signature(paths: Iterable[Optional[Path]]) -> Tuple[Tuple[str, bool, int, int], ...]:
    """
    Build a deterministic signature of file existence, mtime_ns, and byte size.
    Used to invalidate cached data automatically if source datasets or reports change.
    """
    sig = []
    for p in paths:
        if p is None:
            continue
        if p.exists():
            st = p.stat()
            sig.append((p.name, True, st.st_mtime_ns, st.st_size))
        else:
            sig.append((p.name, False, 0, 0))
    return tuple(sig)
