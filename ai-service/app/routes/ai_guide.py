from fastapi import APIRouter, Depends, Request
from app.models.ai_guide import AiGuideChatRequest
from app.models.ai_tasks import ExplainRequest, HintRequest, MistakeRequest
from app.security import require_internal_token
from app.services.llm.base import ChatMessage, LLMProvider
from app.services.llm.context import build_user_message
from app.services.llm.prompts import (
    AI_GUIDE_EXPLAIN_PROMPT,
    AI_GUIDE_HINT_PROMPT,
    AI_GUIDE_MISTAKE_PROMPT,
    AI_GUIDE_SYSTEM_PROMPT,
)

router = APIRouter(
    prefix="/internal/ai-guide",
    dependencies=[Depends(require_internal_token)],
)


def get_llm_provider(request: Request) -> LLMProvider:
    return request.app.state.llm_provider


def _run_llm_task(
    *,
    request: Request,
    provider: LLMProvider,
    system: str,
    messages: list[ChatMessage],
) -> dict[str, object]:
    max_tokens = request.app.state.settings.ai_llm_max_output_tokens
    result = provider.generate(
        system=system,
        messages=messages,
        max_tokens=max_tokens,
    )
    return {
        "success": True,
        "data": {
            "reply": result.text,
            "model": result.model,
            "usage": {
                "inputTokens": result.input_tokens,
                "outputTokens": result.output_tokens,
            },
        },
    }


@router.post("/chat")
def ai_guide_chat(
    payload: AiGuideChatRequest,
    request: Request,
    provider: LLMProvider = Depends(get_llm_provider),
) -> dict[str, object]:
    messages: list[ChatMessage] = [
        ChatMessage(role=turn.role, content=turn.content)
        for turn in payload.history
    ]
    messages.append(ChatMessage(role="user", content=payload.message))
    return _run_llm_task(
        request=request,
        provider=provider,
        system=AI_GUIDE_SYSTEM_PROMPT,
        messages=messages,
    )


@router.post("/hint")
def ai_guide_hint(
    payload: HintRequest,
    request: Request,
    provider: LLMProvider = Depends(get_llm_provider),
) -> dict[str, object]:
    user_text = build_user_message(
        [
            ("mission_title", payload.missionTitle),
            ("mission_description", payload.missionDescription),
            ("hint_level", str(payload.hintLevel)),
            ("learner_code", payload.learnerCode),
        ]
    )
    return _run_llm_task(
        request=request,
        provider=provider,
        system=AI_GUIDE_HINT_PROMPT,
        messages=[ChatMessage(role="user", content=user_text)],
    )


@router.post("/explain")
def ai_guide_explain(
    payload: ExplainRequest,
    request: Request,
    provider: LLMProvider = Depends(get_llm_provider),
) -> dict[str, object]:
    blocks: list[tuple[str, str]] = []
    if payload.topic is not None:
        blocks.append(("topic", payload.topic))
    if payload.code is not None:
        blocks.append(("code_snippet", payload.code))

    user_text = build_user_message(blocks)
    return _run_llm_task(
        request=request,
        provider=provider,
        system=AI_GUIDE_EXPLAIN_PROMPT,
        messages=[ChatMessage(role="user", content=user_text)],
    )


@router.post("/analyze-mistake")
def ai_guide_analyze_mistake(
    payload: MistakeRequest,
    request: Request,
    provider: LLMProvider = Depends(get_llm_provider),
) -> dict[str, object]:
    blocks: list[tuple[str, str]] = [
        ("mission_title", payload.missionTitle),
        ("mission_description", payload.missionDescription),
        ("learner_code", payload.learnerCode),
    ]
    if payload.errorOutput is not None:
        blocks.append(("error_output", payload.errorOutput))

    user_text = build_user_message(blocks)
    return _run_llm_task(
        request=request,
        provider=provider,
        system=AI_GUIDE_MISTAKE_PROMPT,
        messages=[ChatMessage(role="user", content=user_text)],
    )
