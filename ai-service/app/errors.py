from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from app.services.llm.base import LLMBadResponse, LLMTimeout, LLMUnavailable
from app.services.ml.adaptive import MLBadInput, MLModelNotReady


def error_response(status_code: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={
            "success": False,
            "error": {
                "code": code,
                "message": message,
            },
        },
    )


def _map_http_code(status_code: int) -> str:
    mapping = {
        400: "VALIDATION_ERROR",
        401: "UNAUTHORIZED",
        403: "FORBIDDEN",
        404: "NOT_FOUND",
        405: "METHOD_NOT_ALLOWED",
    }
    if status_code in mapping:
        return mapping[status_code]
    return "INTERNAL_ERROR" if status_code >= 500 else "REQUEST_ERROR"


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(
        _request: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        code = _map_http_code(exc.status_code)
        message = (
            "Internal server error"
            if exc.status_code >= 500
            else (str(exc.detail) if exc.detail else "Request failed")
        )
        return error_response(exc.status_code, code, message)

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        _request: Request, _exc: RequestValidationError
    ) -> JSONResponse:
        return error_response(400, "VALIDATION_ERROR", "Invalid request payload")

    @app.exception_handler(LLMTimeout)
    async def llm_timeout_handler(_request: Request, _exc: LLMTimeout) -> JSONResponse:
        return error_response(504, "AI_TIMEOUT", "AI Guide request timed out")

    @app.exception_handler(LLMUnavailable)
    async def llm_unavailable_handler(
        _request: Request, _exc: LLMUnavailable
    ) -> JSONResponse:
        return error_response(502, "AI_UNAVAILABLE", "AI Guide is currently unavailable")

    @app.exception_handler(LLMBadResponse)
    async def llm_bad_response_handler(
        _request: Request, _exc: LLMBadResponse
    ) -> JSONResponse:
        return error_response(502, "AI_BAD_RESPONSE", "AI Guide returned an invalid response")

    @app.exception_handler(MLModelNotReady)
    async def ml_model_not_ready_handler(
        _request: Request, _exc: MLModelNotReady
    ) -> JSONResponse:
        return error_response(503, "MODEL_NOT_READY", "Adaptive difficulty model is not ready")

    @app.exception_handler(MLBadInput)
    async def ml_bad_input_handler(
        _request: Request, _exc: MLBadInput
    ) -> JSONResponse:
        return error_response(400, "VALIDATION_ERROR", "Invalid adaptive difficulty input")

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(
        _request: Request, _exc: Exception
    ) -> JSONResponse:
        return error_response(500, "INTERNAL_ERROR", "Internal server error")
