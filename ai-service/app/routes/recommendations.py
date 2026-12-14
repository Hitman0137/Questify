from fastapi import APIRouter, Depends, Request
from app.models.recommendations import BossMixRequest, RecommendationRequest
from app.security import require_internal_token
from app.services.ml.adaptive import AdaptiveDifficultyModel
from app.services.recommendations import (
    build_recommendations,
    compute_boss_mix_weights,
)

router = APIRouter(
    prefix="/internal/recommendations",
    dependencies=[Depends(require_internal_token)],
)


def get_optional_adaptive_model(request: Request) -> AdaptiveDifficultyModel | None:
    return getattr(request.app.state, "adaptive_model", None)


@router.post("")
def recommend_next(
    payload: RecommendationRequest,
    model: AdaptiveDifficultyModel | None = Depends(get_optional_adaptive_model),
) -> dict[str, object]:
    result = build_recommendations(payload, model)
    return {
        "success": True,
        "data": {
            "recommendations": result.recommendations,
            "weakTopics": result.weak_topics,
            "source": result.source,
        },
    }


@router.post("/boss-mix")
def boss_mix_weights(
    payload: BossMixRequest,
    model: AdaptiveDifficultyModel | None = Depends(get_optional_adaptive_model),
) -> dict[str, object]:
    result = compute_boss_mix_weights(payload, model)
    return {
        "success": True,
        "data": {
            "weights": result.weights,
            "source": result.source,
        },
    }