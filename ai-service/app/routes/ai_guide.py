from fastapi import APIRouter, Depends, Request
from app.models.ai_guide import AiGuideChatRequest
from app.security import require_internal_token
from app.services.llm.base import ChatMessage, LLMProvider
from app.services.llm.prompts import AI_GUIDE_SYSTEM_PROMPT

router = APIRouter(
    prefix="/internal/ai-guide",
    dependencies=[Depends(require_internal_token)],
)


def get_llm_provider(request: Request) -> LLMProvider:
    return request.app.state.llm_provider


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

    max_tokens = request.app.state.settings.ai_llm_max_output_tokens
    result = provider.generate(
        system=AI_GUIDE_SYSTEM_PROMPT,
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
