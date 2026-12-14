from pathlib import Path
import logging
import sys
import time
from fastapi import FastAPI, Request
from app.config import Settings, load_settings
from app.errors import register_exception_handlers
from app.routes.adaptive import router as adaptive_router
from app.routes.ai_guide import router as ai_guide_router
from app.routes.health import router as health_router
from app.routes.internal import router as internal_router
from app.routes.recommendations import router as recommendations_router
from app.services.llm.base import LLMProvider, create_llm_provider
from app.services.ml.adaptive import AdaptiveDifficultyModel, load_adaptive_model

logger = logging.getLogger("questify.ai")
_UNSET = object()


def create_app(
    settings: Settings | None = None,
    *,
    llm_provider: LLMProvider | None = None,
    adaptive_model: AdaptiveDifficultyModel | None | object = _UNSET,
    load_env_file: bool = True,
) -> FastAPI:
    resolved_settings = settings or load_settings(load_env_file=load_env_file)
    resolved_provider = llm_provider or create_llm_provider(resolved_settings)
    if adaptive_model is _UNSET:
        model_path = (
            Path(resolved_settings.ai_adaptive_model_path)
            if resolved_settings.ai_adaptive_model_path
            else None
        )
        resolved_adaptive_model: AdaptiveDifficultyModel | None = load_adaptive_model(model_path)
    else:
        resolved_adaptive_model = adaptive_model  # type: ignore[assignment]
    is_dev = resolved_settings.ai_env == "development"

    application = FastAPI(
        title="Questify AI Service",
        version="0.1.0",
        docs_url="/docs" if is_dev else None,
        redoc_url="/redoc" if is_dev else None,
        openapi_url="/openapi.json" if is_dev else None,
    )
    application.state.settings = resolved_settings
    application.state.llm_provider = resolved_provider
    application.state.adaptive_model = resolved_adaptive_model

    @application.middleware("http")
    async def log_request_summary(request: Request, call_next):
        start = time.perf_counter()
        response = await call_next(request)
        duration_ms = round((time.perf_counter() - start) * 1000, 2)
        logger.info(
            "%s %s -> %s (%.2fms)",
            request.method,
            request.url.path,
            response.status_code,
            duration_ms,
        )
        return response

    register_exception_handlers(application)
    application.include_router(health_router)
    application.include_router(internal_router)
    application.include_router(ai_guide_router)
    application.include_router(adaptive_router)
    application.include_router(recommendations_router)

    return application


try:
    app = create_app()
except RuntimeError as exc:
    logger.error("Startup error: %s", exc)
    sys.exit(1)
