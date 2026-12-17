"""
Centralized project-root, dataset, and results path resolution for SCCS.
"""

from __future__ import annotations

from pathlib import Path
from typing import Optional, Tuple


def get_project_root() -> Path:
    """Return the repository root directory containing shared `data/` and `results/`."""
    here = Path(__file__).resolve()
    for candidate in here.parents:
        if (candidate / "data").is_dir() and (
            (candidate / "backend").is_dir() or (candidate / "results").is_dir()
        ):
            return candidate
    return here.parents[3] if len(here.parents) > 3 else here.parents[-1]


def get_data_dir(base_dir: Optional[Path] = None) -> Path:
    """Return the `data` directory under the project root."""
    root = base_dir if base_dir is not None else get_project_root()
    return root / "data"


def get_raw_data_dir(base_dir: Optional[Path] = None) -> Path:
    """Return `data/raw` under the project root."""
    return get_data_dir(base_dir) / "raw"


def get_processed_data_dir(base_dir: Optional[Path] = None) -> Path:
    """Return `data/processed` under the project root."""
    return get_data_dir(base_dir) / "processed"


def get_results_dir(subdir: Optional[str] = None, base_dir: Optional[Path] = None) -> Path:
    """Ensure and return `results/` or `results/<subdir>/` under the project root."""
    root = base_dir if base_dir is not None else get_project_root()
    results_dir = root / "results" / subdir if subdir else root / "results"
    results_dir.mkdir(parents=True, exist_ok=True)
    return results_dir


def resolve_processed_data_paths(base_dir: Optional[Path] = None) -> Tuple[str, str]:
    """Locate cleaned company and relationship CSV files reliably from any working directory."""
    root = base_dir if base_dir is not None else get_project_root()
    comp_candidates = [
        root / "data" / "processed" / "clean_companies.csv",
        root / "processed" / "clean_companies.csv",
        Path("data/processed/clean_companies.csv"),
        Path("processed/clean_companies.csv"),
    ]
    rel_candidates = [
        root / "data" / "processed" / "clean_relations.csv",
        root / "processed" / "clean_relations.csv",
        Path("data/processed/clean_relations.csv"),
        Path("processed/clean_relations.csv"),
    ]
    comp_path = next((p for p in comp_candidates if p.exists()), None)
    rel_path = next((p for p in rel_candidates if p.exists()), None)
    if not comp_path or not rel_path:
        raise FileNotFoundError(
            f"Could not locate cleaned datasets. Checked: {comp_candidates} and {rel_candidates}"
        )
    return str(comp_path), str(rel_path)


def resolve_raw_data_paths(base_dir: Optional[Path] = None) -> Tuple[str, str]:
    """Locate raw Sectivia company and relationship CSV files reliably from any working directory."""
    root = base_dir if base_dir is not None else get_project_root()
    comp_candidates = [
        root / "data" / "raw" / "sectivia-companies.csv",
        root / "raw" / "sectivia-companies.csv",
        Path("data/raw/sectivia-companies.csv"),
        Path("raw/sectivia-companies.csv"),
    ]
    rel_candidates = [
        root / "data" / "raw" / "sectivia-relations.csv",
        root / "raw" / "sectivia-relations.csv",
        Path("data/raw/sectivia-relations.csv"),
        Path("raw/sectivia-relations.csv"),
    ]
    comp_path = next((p for p in comp_candidates if p.exists()), None)
    rel_path = next((p for p in rel_candidates if p.exists()), None)
    if not comp_path or not rel_path:
        raise FileNotFoundError(
            f"Could not locate raw datasets. Checked: {comp_candidates} and {rel_candidates}"
        )
    return str(comp_path), str(rel_path)
