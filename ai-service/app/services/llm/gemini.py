import logging
from google import genai
from google.genai import types
from google.genai.errors import APIError
import httpx2
from app.services.llm.base import (
    ChatMessage,
    LLMBadResponse,
    LLMResult,
    LLMTimeout,
    LLMUnavailable,
)

logger = logging.getLogger("questify.ai.llm")


DEFAULT_THINKING_LEVEL = types.ThinkingLevel.MINIMAL

class GeminiProvider:
    def __init__(self, *, api_key: str, model: str, timeout_seconds: int) -> None:
        self._model = model
        self._timeout_ms = max(1, int(timeout_seconds)) * 1000
        self._client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(timeout=self._timeout_ms),
        )

    def generate(
        self,
        system: str,
        messages: list[ChatMessage],
        max_tokens: int,
    ) -> LLMResult:
        contents = [
            types.Content(
                role="model" if msg.role == "assistant" else "user",
                parts=[types.Part.from_text(text=msg.content)],
            )
            for msg in messages
        ]

        config = types.GenerateContentConfig(
            system_instruction=system,
            max_output_tokens=max_tokens,
            thinking_config=types.ThinkingConfig(thinking_level=DEFAULT_THINKING_LEVEL),
            http_options=types.HttpOptions(timeout=self._timeout_ms),
        )

        try:
            response = self._client.models.generate_content(
                model=self._model,
                contents=contents,
                config=config,
            )
        except (TimeoutError, httpx2.TimeoutException) as exc:
            logger.warning("Gemini request timed out: %s", type(exc).__name__)
            raise LLMTimeout("AI provider timed out") from None
        except APIError as exc:
            status_code = getattr(exc, "code", None)
            logger.warning(
                "Gemini API error: %s status=%s",
                type(exc).__name__,
                status_code,
            )
            if status_code in (408, 504):
                raise LLMTimeout("AI provider timed out") from None
            raise LLMUnavailable("AI provider unavailable") from None
        except Exception as exc:
            logger.warning("Gemini client error: %s", type(exc).__name__)
            raise LLMUnavailable("AI provider unavailable") from None

        try:
            text = getattr(response, "text", None)
        except Exception:
            text = None
        if not isinstance(text, str) or not text.strip():
            raise LLMBadResponse("AI provider returned an empty response")

        usage = getattr(response, "usage_metadata", None)
        input_tokens = int(getattr(usage, "prompt_token_count", 0) or 0)
        output_tokens = int(getattr(usage, "candidates_token_count", 0) or 0)
        model_name = getattr(response, "model_version", None) or self._model

        return LLMResult(
            text=text.strip(),
            model=str(model_name),
            input_tokens=max(0, input_tokens),
            output_tokens=max(0, output_tokens),
        )
