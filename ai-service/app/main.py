import logging
import sys
from fastapi import FastAPI, Request
from app.config import Settings, load_settings
from app.errors import register_exception_handlers
from app.routes.health import router as health_router
from app.routes.internal import router as internal_router

logger = logging.getLogger("questify.ai")


def create_app(
    settings: Settings | None = None,
    *,
    load_env_file: bool = True,
) -> FastAPI:
    resolved_settings = settings or load_settings(load_env_file=load_env_file)
    is_dev = resolved_settings.ai_env == "development"

    application = FastAPI(
        title="Questify AI Service",
        version="0.1.0",
        docs_url="/docs" if is_dev else None,
        redoc_url="/redoc" if is_dev else None,
        openapi_url="/openapi.json" if is_dev else None,
    )
    application.state.settings = resolved_settings

    @application.middleware("http")
    async def log_request_summary(request: Request, call_next):
        response = await call_next(request)
        logger.info("%s %s -> %s", request.method, request.url.path, response.status_code)
        return response

    register_exception_handlers(application)
    application.include_router(health_router)
    application.include_router(internal_router)

    return application


try:
    app = create_app()
except RuntimeError as exc:
    logger.error("Startup error: %s", exc)
    sys.exit(1)
