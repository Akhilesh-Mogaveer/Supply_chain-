"""Thread-safe dependency injection and signature-validated caching for SCCS engine state."""

from __future__ import annotations

import json
import threading
from pathlib import Path
from typing import Any, Callable, Dict, Optional, Tuple, TypeVar

import networkx as nx
import pandas as pd
from fastapi import Depends, Request

from app.core.config import Settings, get_settings
from app.core.exceptions import ResourceDataUnavailableError
from app.core.logging import get_logger
from app.utils.path_utils import (
    compute_files_signature,
    resolve_processed_dataset_paths,
)
from sccs.network.build_network import build_network
from sccs.simulation.disruption_simulator import DisruptionSimulator

T = TypeVar("T")
logger = get_logger("sccs_backend.dependencies")


class EngineRegistry:
    """
    Holds the read-only master graph and signature-validated read caches for verified
    CSV/JSON reports and derived analytics.
    """

    def __init__(self, settings: Settings):
        self.settings = settings
        self._lock = threading.RLock()
        self._graph_signature: Optional[Tuple[Any, ...]] = None
        self._master_graph: Optional[nx.DiGraph] = None
        self._simulator: Optional[DisruptionSimulator] = None
        self._artifact_cache: Dict[str, Tuple[Tuple[Any, ...], Any]] = {}

    def _current_dataset_signature(self) -> Tuple[Path, Path, Tuple[Any, ...]]:
        comp_path, rel_path = resolve_processed_dataset_paths(self.settings)
        sig = compute_files_signature([comp_path, rel_path])
        return comp_path, rel_path, sig

    def get_master_graph(self) -> nx.DiGraph:
        """
        Return the read-only master graph, reloading automatically if source CSVs changed.
        Callers must NEVER mutate this graph directly.
        """
        comp_path, rel_path, sig = self._current_dataset_signature()
        with self._lock:
            if (
                not self.settings.ENABLE_CACHE
                or self._master_graph is None
                or self._graph_signature != sig
            ):
                logger.info(
                    "Loading SCCS master graph from %s and %s",
                    comp_path.name,
                    rel_path.name,
                )
                graph = build_network(str(comp_path), str(rel_path))
                self._master_graph = graph
                self._graph_signature = sig
                self._simulator = DisruptionSimulator(master_graph=graph)
                self._artifact_cache.clear()
            return self._master_graph

    def get_simulator(self) -> DisruptionSimulator:
        """
        Return a DisruptionSimulator bound to the up-to-date read-only master graph.
        `DisruptionSimulator` clones `master_graph.copy()` per simulation.
        """
        self.get_master_graph()
        with self._lock:
            assert self._simulator is not None
            return self._simulator

    def get_or_load_cached(
        self,
        cache_key: str,
        watched_files: Tuple[Path, ...],
        loader: Callable[[], T],
    ) -> T:
        """
        Load or compute a read-only artifact cached against the file-stat signature
        of `watched_files` and the active dataset signature.
        """
        _, _, ds_sig = self._current_dataset_signature()
        full_sig = ds_sig + compute_files_signature(watched_files)

        with self._lock:
            if self.settings.ENABLE_CACHE and cache_key in self._artifact_cache:
                cached_sig, cached_val = self._artifact_cache[cache_key]
                if cached_sig == full_sig:
                    return cached_val

        value = loader()

        if self.settings.ENABLE_CACHE:
            with self._lock:
                self._artifact_cache[cache_key] = (full_sig, value)
        return value

    def load_csv_cached(self, cache_key: str, csv_path: Path) -> Optional[pd.DataFrame]:
        """Return a copy of a CSV DataFrame if it exists, cached by file signature."""
        if not csv_path.is_file():
            return None
        df = self.get_or_load_cached(
            cache_key,
            (csv_path,),
            lambda: pd.read_csv(csv_path),
        )
        return df.copy()

    def load_json_cached(self, cache_key: str, json_path: Path) -> Optional[Dict[str, Any]]:
        """Return parsed JSON dictionary if file exists, cached by file signature."""
        if not json_path.is_file():
            return None

        def _read() -> Dict[str, Any]:
            with open(json_path, "r", encoding="utf-8") as fh:
                return json.load(fh)

        return self.get_or_load_cached(cache_key, (json_path,), _read)

    def require_json_cached(self, cache_key: str, json_path: Path, label: str) -> Dict[str, Any]:
        """Load JSON artifact or raise ResourceDataUnavailableError."""
        payload = self.load_json_cached(cache_key, json_path)
        if payload is None:
            raise ResourceDataUnavailableError(f"Required {label} artifact is unavailable.")
        return payload

    def invalidate_artifact(self, cache_key: str) -> None:
        """Remove a single cached artifact entry without disturbing the master graph."""
        with self._lock:
            self._artifact_cache.pop(cache_key, None)

    def clear_cache(self) -> None:
        """Clear cached artifacts and graph (useful in tests)."""
        with self._lock:
            self._graph_signature = None
            self._master_graph = None
            self._simulator = None
            self._artifact_cache.clear()


_fallback_lock = threading.RLock()
_fallback_registry: Optional[EngineRegistry] = None


def get_app_settings() -> Settings:
    """FastAPI dependency returning application Settings."""
    return get_settings()


def get_engine_registry(
    request: Request,
    settings: Settings = Depends(get_app_settings),
) -> EngineRegistry:
    """FastAPI dependency returning the app-scoped EngineRegistry."""
    registry = getattr(request.app.state, "registry", None)
    if registry is not None:
        return registry
    global _fallback_registry
    with _fallback_lock:
        if _fallback_registry is None or _fallback_registry.settings != settings:
            _fallback_registry = EngineRegistry(settings)
        return _fallback_registry
