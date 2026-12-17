"""Environment-based application configuration for the SCCS FastAPI backend."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any, List, Optional

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def get_backend_root() -> Path:
    """Return the `backend/` root directory."""
    return Path(__file__).resolve().parents[2]


def get_repo_root() -> Path:
    """Return the repository root containing `data/`, `results/`, and `backend/`."""
    here = Path(__file__).resolve()
    for candidate in here.parents:
        if (candidate / "data").is_dir() and (candidate / "backend").is_dir():
            return candidate
    return here.parents[3] if len(here.parents) > 3 else here.parents[-1]


class Settings(BaseSettings):
    """Typed backend runtime settings loaded from environment variables or `backend/.env`."""

    APP_NAME: str = "Supply Chain Cascade Simulator (SCCS) API"
    APP_VERSION: str = "0.7.0"
    ENVIRONMENT: str = "development"
    API_V1_PREFIX: str = "/api/v1"
    DEBUG: bool = False
    LOG_LEVEL: str = "INFO"

    CORS_ORIGINS: List[str] = Field(
        default_factory=lambda: [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ]
    )
    CORS_ALLOW_CREDENTIALS: bool = True

    ENABLE_CACHE: bool = True
    DEFAULT_PAGE_SIZE: int = 50
    MAX_PAGE_SIZE: int = 250
    MAX_MULTI_DISRUPTION_TARGETS: int = 25

    DATA_DIR: Optional[Path] = None
    RESULTS_DIR: Optional[Path] = None

    model_config = SettingsConfigDict(
        env_prefix="SCCS_",
        env_file=str(get_backend_root() / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def _parse_cors_origins(cls, value: Any) -> List[str]:
        if value is None:
            return []
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return []
            if raw.startswith("["):
                parsed = json.loads(raw)
                return [str(v).strip() for v in parsed if str(v).strip()]
            return [item.strip() for item in raw.split(",") if item.strip()]
        if isinstance(value, (list, tuple, set)):
            return [str(item).strip() for item in value if str(item).strip()]
        return [str(value).strip()]

    @field_validator("DATA_DIR", "RESULTS_DIR", mode="before")
    @classmethod
    def _resolve_optional_dir(cls, value: Any) -> Optional[Path]:
        if value is None or (isinstance(value, str) and not value.strip()):
            return None
        path = Path(str(value).strip())
        if not path.is_absolute():
            path = (get_backend_root() / path).resolve()
        return path

    @property
    def resolved_data_dir(self) -> Path:
        """Return the active `data/` directory."""
        return self.DATA_DIR if self.DATA_DIR is not None else get_repo_root() / "data"

    @property
    def resolved_results_dir(self) -> Path:
        """Return the active `results/` directory."""
        return self.RESULTS_DIR if self.RESULTS_DIR is not None else get_repo_root() / "results"

    @property
    def effective_cors_allow_credentials(self) -> bool:
        """Never allow credentials alongside wildcard origins."""
        if "*" in self.CORS_ORIGINS:
            return False
        return self.CORS_ALLOW_CREDENTIALS


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached singleton Settings instance."""
    return Settings()
