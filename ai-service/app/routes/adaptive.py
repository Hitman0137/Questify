from fastapi import APIRouter, Depends, Request
from app.models.adaptive import NextDifficultyRequest
from app.security import require_internal_token
from app.services.ml.adaptive import (
    AdaptiveDifficultyModel,
    AttemptFeatureInput,
    MLModelNotReady,
)

router = APIRouter(
    prefix="/internal/adaptive",
    dependencies=[Depends(require_internal_token)],
)


def get_adaptive_model(request: Request) -> AdaptiveDifficultyModel:
    model = getattr(request.app.state, "adaptive_model", None)
    if model is None:
        raise MLModelNotReady("Adaptive difficulty model is not loaded")
    return model


@router.post("/next-difficulty")
def next_difficulty(
    payload: NextDifficultyRequest,
    model: AdaptiveDifficultyModel = Depends(get_adaptive_model),
) -> dict[str, object]:
    attempts = [
        AttemptFeatureInput(
            topic_tag=item.topicTag,
            difficulty=item.difficulty,
            is_correct=item.isCorrect,
            time_taken_sec=float(item.timeTakenSec),
        )
        for item in payload.recentAttempts
    ]
    prediction = model.recommend(
        attempts=attempts,
        current_difficulty=payload.currentDifficulty,
    )
    return {
        "success": True,
        "data": {
            "recommendedDifficulty": prediction.recommended_difficulty,
            "confidence": prediction.confidence,
            "topicWeights": prediction.topic_weights,
            "reason": prediction.reason,
        },
    }