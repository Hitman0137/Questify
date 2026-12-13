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
ALLOWED_API_ERROR_STATUSES = frozenset(
    {
        "INVALID_ARGUMENT",
        "FAILED_PRECONDITION",
        "PERMISSION_DENIED",
        "NOT_FOUND",
        "RESOURCE_EXHAUSTED",
        "UNAVAILABLE",
        "DEADLINE_EXCEEDED",
    }
)


def _extract_finish_reason_name(response: object) -> str | None:
    candidates = getattr(response, "candidates", None)
    if not isinstance(candidates, (list, tuple)) or not candidates:
        return None
    finish_reason = getattr(candidates[0], "finish_reason", None)
    name = getattr(finish_reason, "name", None)
    return str(name) if isinstance(name, str) and name else None


def _classify_bad_response(response: object, text_error: bool) -> tuple[str, str | None]:
    if text_error:
        return "unexpected_shape", None

    finish_reason_name = _extract_finish_reason_name(response)
    prompt_feedback = getattr(response, "prompt_feedback", None)
    if getattr(prompt_feedback, "block_reason", None) is not None:
        return "blocked_or_no_candidates", finish_reason_name

    candidates = getattr(response, "candidates", None)
    if not isinstance(candidates, (list, tuple)) or not candidates:
        return "blocked_or_no_candidates", finish_reason_name

    if finish_reason_name is not None and finish_reason_name != "STOP":
        return "blocked_or_no_candidates", finish_reason_name

    text = getattr(response, "text", None)
    if text is None or isinstance(text, str):
        return "empty_text", finish_reason_name

    return "unexpected_shape", finish_reason_name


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
            raw_status = getattr(exc, "status", None)
            api_status = raw_status if raw_status in ALLOWED_API_ERROR_STATUSES else "other"
            logger.warning(
                "Gemini API error: %s status=%s api_status=%s",
                type(exc).__name__,
                status_code,
                api_status,
            )
            if status_code in (408, 504):
                raise LLMTimeout("AI provider timed out") from None
            raise LLMUnavailable("AI provider unavailable") from None
        except Exception as exc:
            logger.warning("Gemini client error: %s", type(exc).__name__)
            raise LLMUnavailable("AI provider unavailable") from None

        text_error = False
        try:
            text = getattr(response, "text", None)
        except Exception:
            text = None
            text_error = True
        if text_error or not isinstance(text, str) or not text.strip():
            reason, finish_reason_name = _classify_bad_response(response, text_error)
            logger.warning(
                "Gemini bad response: reason=%s finish_reason=%s",
                reason,
                finish_reason_name or "none",
            )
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
