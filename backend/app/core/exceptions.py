"""Domain exceptions and safe FastAPI exception handlers."""

from __future__ import annotations

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.core.logging import get_logger

logger = get_logger("sccs_backend.exceptions")


class SCCSBackendError(Exception):
    """Base exception for SCCS backend API errors."""

    status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR
    error_code: str = "INTERNAL_SERVER_ERROR"

    def __init__(self, message: str, detail: str | None = None):
        super().__init__(message)
        self.message = message
        self.detail = detail


class CompanyNotFoundError(SCCSBackendError):
    """Raised when a queried company ID or name does not exist in the graph."""

    status_code = status.HTTP_404_NOT_FOUND
    error_code = "COMPANY_NOT_FOUND"


class ResourceNotFoundError(SCCSBackendError):
    """Raised when a requested scenario or report artifact is not found."""

    status_code = status.HTTP_404_NOT_FOUND
    error_code = "RESOURCE_NOT_FOUND"


class InvalidSimulationRequestError(SCCSBackendError):
    """Raised when a simulation input fails validation (duplicates, empty, ambiguous)."""

    status_code = status.HTTP_400_BAD_REQUEST
    error_code = "INVALID_SIMULATION_REQUEST"


class ResourceDataUnavailableError(SCCSBackendError):
    """Raised when required datasets or analysis outputs are missing."""

    status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
    error_code = "DATA_UNAVAILABLE"


def _error_payload(message: str, error_code: str, details: object = None) -> dict:
    meta = {"error_code": error_code}
    if details is not None:
        meta["details"] = details
    return {
        "success": False,
        "message": message,
        "data": None,
        "meta": meta,
    }


def register_exception_handlers(app: FastAPI) -> None:
    """Register structured, leak-free JSON exception handlers on the FastAPI app."""

    @app.exception_handler(SCCSBackendError)
    async def _handle_sccs_error(_request: Request, exc: SCCSBackendError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_payload(exc.message, exc.error_code, exc.detail),
        )

    @app.exception_handler(HTTPException)
    async def _handle_http_exception(_request: Request, exc: HTTPException) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_payload(str(exc.detail), f"HTTP_{exc.status_code}"),
        )

    @app.exception_handler(RequestValidationError)
    async def _handle_validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
        sanitized_errors = [
            {
                "loc": [str(part) for part in err.get("loc", [])],
                "msg": str(err.get("msg", "Invalid input")),
                "type": str(err.get("type", "value_error")),
            }
            for err in exc.errors()
        ]
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content=_error_payload(
                "Request validation failed",
                "VALIDATION_ERROR",
                sanitized_errors,
            ),
        )

    @app.exception_handler(Exception)
    async def _handle_unexpected_error(_request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled backend error: %s", exc.__class__.__name__)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=_error_payload(
                "An unexpected internal server error occurred.",
                "INTERNAL_SERVER_ERROR",
            ),
        )
