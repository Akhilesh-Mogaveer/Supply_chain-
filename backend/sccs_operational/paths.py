"""Cross-platform path helpers for the isolated `data/operational/` store."""

from __future__ import annotations

from pathlib import Path
from typing import Optional


def get_project_root() -> Path:
    """Return the repository root containing `data/` and `backend/`."""
    here = Path(__file__).resolve()
    for candidate in here.parents:
        if (candidate / "data").is_dir() and (candidate / "backend").is_dir():
            return candidate
    return here.parents[2] if len(here.parents) > 2 else here.parents[-1]


def get_operational_root(base_dir: Optional[Path] = None) -> Path:
    """Return `data/operational/` under the project root."""
    root = base_dir if base_dir is not None else get_project_root()
    return root / "data" / "operational"


def get_operational_subdir(subdir: str, base_dir: Optional[Path] = None) -> Path:
    """Ensure and return `data/operational/<subdir>/` without mutating existing datasets."""
    allowed = {"raw", "processed", "scenarios", "reports"}
    if subdir not in allowed:
        raise ValueError(f"Unsupported operational subdir '{subdir}'. Expected one of {sorted(allowed)}.")
    target = get_operational_root(base_dir) / subdir
    target.mkdir(parents=True, exist_ok=True)
    return target


def get_structural_companies_path(base_dir: Optional[Path] = None) -> Path:
    """Return the read-only path to `data/processed/clean_companies.csv`."""
    root = base_dir if base_dir is not None else get_project_root()
    return root / "data" / "processed" / "clean_companies.csv"


def get_structural_relations_path(base_dir: Optional[Path] = None) -> Path:
    """Return the read-only path to `data/processed/clean_relations.csv`."""
    root = base_dir if base_dir is not None else get_project_root()
    return root / "data" / "processed" / "clean_relations.csv"
