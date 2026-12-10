from dataclasses import dataclass
from typing import Literal, Protocol
from app.config import Settings


@dataclass(frozen=True)
class ChatMessage:
    role: Literal["user", "assistant"]
    content: str


@dataclass(frozen=True)
class LLMResult:
    text: str
    model: str
    input_tokens: int
    output_tokens: int


class LLMError(Exception):
    """Base class for provider-agnostic LLM errors."""


class LLMTimeout(LLMError):
    """Raised when the LLM provider request times out."""


class LLMUnavailable(LLMError):
    """Raised when the LLM provider is unreachable or returns an API error."""


class LLMBadResponse(LLMError):
    """Raised when the LLM provider returns an empty or malformed response."""


class LLMProvider(Protocol):
    def generate(
        self,
        system: str,
        messages: list[ChatMessage],
        max_tokens: int,
    ) -> LLMResult:
        ...


def create_llm_provider(settings: Settings) -> LLMProvider:
    if settings.ai_provider == "gemini":
        from app.services.llm.gemini import GeminiProvider

        return GeminiProvider(
            api_key=settings.ai_api_key,
            model=settings.ai_model,
            timeout_seconds=settings.ai_llm_timeout_seconds,
        )

    raise RuntimeError(f"Unsupported AI_PROVIDER: {settings.ai_provider}")
