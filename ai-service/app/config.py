from dataclasses import dataclass
import os
from pathlib import Path
from dotenv import load_dotenv

DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8000
MIN_TOKEN_LENGTH = 32
DEFAULT_TIMEOUT_SECONDS = 20
MAX_TIMEOUT_SECONDS = 120
DEFAULT_MAX_OUTPUT_TOKENS = 512
MAX_OUTPUT_TOKENS_LIMIT = 8192
SUPPORTED_PROVIDERS = frozenset({"gemini"})
PLACEHOLDER_MARKERS = ("replace-with", "your-api-key", "changeme")
ENV_FILE_PATH = Path(__file__).resolve().parent.parent / ".env"


def _looks_like_placeholder(value: str) -> bool:
    lowered = value.lower()
    return any(marker in lowered for marker in PLACEHOLDER_MARKERS)


@dataclass(frozen=True)
class Settings:
    ai_env: str
    ai_host: str
    ai_port: int
    ai_internal_token: str
    ai_provider: str
    ai_api_key: str
    ai_model: str
    ai_llm_timeout_seconds: int
    ai_llm_max_output_tokens: int
    ai_adaptive_model_path: str | None = None


def _parse_bounded_int(name: str, default: int, min_val: int, max_val: int) -> int:
    raw = os.getenv(name, str(default)).strip()
    try:
        value = int(raw)
    except ValueError as exc:
        raise RuntimeError(f"{name} must be a valid integer") from exc
    if value < min_val or value > max_val:
        raise RuntimeError(f"{name} must be between {min_val} and {max_val}")
    return value


def load_settings(*, load_env_file: bool = True) -> Settings:
    if load_env_file and ENV_FILE_PATH.exists():
        load_dotenv(dotenv_path=ENV_FILE_PATH, override=False)

    ai_env = os.getenv("AI_ENV", "production").strip().lower() or "production"
    ai_host = os.getenv("AI_HOST", DEFAULT_HOST).strip() or DEFAULT_HOST
    port_env = "PORT" if os.getenv("PORT") and not os.getenv("AI_PORT") else "AI_PORT"
    ai_port = _parse_bounded_int(port_env, DEFAULT_PORT, 1, 65535)

    token = os.getenv("AI_INTERNAL_TOKEN", "").strip()
    if _looks_like_placeholder(token):
        raise RuntimeError(
            "AI_INTERNAL_TOKEN still looks like a placeholder; set a real secret"
        )
    if len(token) < MIN_TOKEN_LENGTH:
        raise RuntimeError(
            f"AI_INTERNAL_TOKEN must be set and at least {MIN_TOKEN_LENGTH} characters long"
        )

    ai_provider = os.getenv("AI_PROVIDER", "").strip().lower()
    if ai_provider not in SUPPORTED_PROVIDERS:
        supported = ", ".join(sorted(SUPPORTED_PROVIDERS))
        raise RuntimeError(f"AI_PROVIDER must be one of: {supported}")

    ai_api_key = os.getenv("AI_API_KEY", "").strip()
    if not ai_api_key:
        raise RuntimeError("AI_API_KEY must be set and non-empty")
    if _looks_like_placeholder(ai_api_key):
        raise RuntimeError(
            "AI_API_KEY still looks like a placeholder; set a real key"
        )

    ai_model = os.getenv("AI_MODEL", "").strip()
    if not ai_model:
        raise RuntimeError("AI_MODEL must be set and non-empty")

    timeout_seconds = _parse_bounded_int(
        "AI_LLM_TIMEOUT_SECONDS", DEFAULT_TIMEOUT_SECONDS, 1, MAX_TIMEOUT_SECONDS
    )
    max_output_tokens = _parse_bounded_int(
        "AI_LLM_MAX_OUTPUT_TOKENS", DEFAULT_MAX_OUTPUT_TOKENS, 1, MAX_OUTPUT_TOKENS_LIMIT
    )
    raw_model_path = os.getenv("AI_ADAPTIVE_MODEL_PATH", "").strip()
    ai_adaptive_model_path = raw_model_path or None

    return Settings(
        ai_env=ai_env,
        ai_host=ai_host,
        ai_port=ai_port,
        ai_internal_token=token,
        ai_provider=ai_provider,
        ai_api_key=ai_api_key,
        ai_model=ai_model,
        ai_llm_timeout_seconds=timeout_seconds,
        ai_llm_max_output_tokens=max_output_tokens,
        ai_adaptive_model_path=ai_adaptive_model_path,
    )
