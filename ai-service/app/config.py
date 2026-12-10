from dataclasses import dataclass
import os
from pathlib import Path
from dotenv import load_dotenv

DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8000
MIN_TOKEN_LENGTH = 32
ENV_FILE_PATH = Path(__file__).resolve().parent.parent / ".env"


@dataclass(frozen=True)
class Settings:
    ai_env: str
    ai_host: str
    ai_port: int
    ai_internal_token: str


def load_settings(*, load_env_file: bool = True) -> Settings:
    if load_env_file and ENV_FILE_PATH.exists():
        load_dotenv(dotenv_path=ENV_FILE_PATH, override=False)

    ai_env = os.getenv("AI_ENV", "production").strip().lower() or "production"
    ai_host = DEFAULT_HOST
    raw_port = os.getenv("AI_PORT", str(DEFAULT_PORT)).strip()
    try:
        ai_port = int(raw_port)
    except ValueError as exc:
        raise RuntimeError("AI_PORT must be a valid integer") from exc

    token = os.getenv("AI_INTERNAL_TOKEN", "").strip()
    if len(token) < MIN_TOKEN_LENGTH:
        raise RuntimeError(
            f"AI_INTERNAL_TOKEN must be set and at least {MIN_TOKEN_LENGTH} characters long"
        )

    return Settings(
        ai_env=ai_env,
        ai_host=ai_host,
        ai_port=ai_port,
        ai_internal_token=token,
    )
