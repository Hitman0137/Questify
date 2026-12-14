from dataclasses import dataclass
from typing import Literal
from app.models.adaptive import AttemptSummary
from app.models.recommendations import (
    BossMixRequest,
    RecommendationRequest,
)
from app.services.ml.adaptive import (
    AdaptiveDifficultyModel,
    AttemptFeatureInput,
    compute_topic_weights,
)

WEAK_ACCURACY_THRESHOLD = 0.70
MIN_WEAK_ATTEMPTS = 2
RETRY_SCORE_THRESHOLD = 70.0
WEIGHT_FLOOR = 0.05
MAX_RECOMMENDATIONS = 3


@dataclass(frozen=True)
class RecommendationResult:
    recommendations: list[dict[str, object]]
    weak_topics: list[dict[str, object]]
    source: Literal["ml", "fallback"]


@dataclass(frozen=True)
class BossMixResult:
    weights: list[dict[str, object]]
    source: Literal["ml", "fallback"]


def _filter_attempts(
    attempts: list[AttemptSummary],
    difficulty_filter: Literal["easy"] | None,
) -> list[AttemptFeatureInput]:
    filtered = [
        AttemptFeatureInput(
            topic_tag=item.topicTag,
            difficulty=item.difficulty,
            is_correct=item.isCorrect,
            time_taken_sec=float(item.timeTakenSec),
        )
        for item in attempts
        if difficulty_filter is None or item.difficulty == difficulty_filter
    ]
    return filtered


def _normalize_weights(items: list[tuple[str, float]]) -> list[dict[str, object]]:
    """Normalize non-negative raw scores so weights sum to 1.0 within 1e-9."""
    total = sum(score for _, score in items)
    if total <= 0.0:
        n = len(items)
        raw = [round(1.0 / n, 8) for _ in items]
    else:
        raw = [round(score / total, 8) for _, score in items]

    diff = round(1.0 - sum(raw), 8)
    if diff != 0.0 and raw:
        max_idx = max(range(len(raw)), key=lambda i: raw[i])
        raw[max_idx] = round(raw[max_idx] + diff, 8)

    result = [
        {"concept": concept, "weight": weight}
        for (concept, _), weight in zip(items, raw)
    ]
    return sorted(result, key=lambda row: (-float(row["weight"]), str(row["concept"])))


def build_recommendations(
    payload: RecommendationRequest,
    adaptive_model: AdaptiveDifficultyModel | None,
) -> RecommendationResult:
    filtered_attempts = _filter_attempts(payload.recentAttempts, payload.difficultyFilter)
    use_ml = adaptive_model is not None and len(filtered_attempts) > 0
    recent_weights = compute_topic_weights(filtered_attempts) if use_ml else {}
    source: Literal["ml", "fallback"] = "ml" if use_ml else "fallback"

    weak_topics: list[dict[str, object]] = []
    for stat in payload.topicStats:
        if stat.attempts >= MIN_WEAK_ATTEMPTS and float(stat.accuracy) < WEAK_ACCURACY_THRESHOLD:
            base_priority = 1.0 - float(stat.accuracy)
            if stat.topicTag in recent_weights:
                priority = round(0.6 * base_priority + 0.4 * recent_weights[stat.topicTag], 4)
            else:
                priority = round(base_priority, 4)
            weak_topics.append(
                {
                    "topicTag": stat.topicTag,
                    "accuracy": round(float(stat.accuracy), 4),
                    "attempts": stat.attempts,
                    "priority": priority,
                }
            )

    weak_topics.sort(key=lambda item: (-float(item["priority"]), str(item["topicTag"])))

    recommendations: list[dict[str, object]] = []
    if weak_topics:
        top_weak = weak_topics[0]
        recommendations.append(
            {
                "type": "review_topic",
                "title": f"Review {top_weak['topicTag']} drills",
                "targetMissionId": None,
                "topicTag": top_weak["topicTag"],
                "reason": "Low accuracy on recent attempts for this concept",
                "priority": len(recommendations) + 1,
            }
        )

    completed_set = set(payload.completedMissions)
    next_unlocked = [m for m in payload.unlockedMissions if m not in completed_set]
    if next_unlocked:
        target_mission = next_unlocked[0]
        recommendations.append(
            {
                "type": "next_mission",
                "title": "Continue next unlocked quest",
                "targetMissionId": target_mission,
                "topicTag": None,
                "reason": "Next sequential quest is unlocked and ready",
                "priority": len(recommendations) + 1,
            }
        )

    low_scores = sorted(
        [m for m in payload.missionScores if float(m.score) < RETRY_SCORE_THRESHOLD],
        key=lambda m: (float(m.score), m.missionId),
    )
    if low_scores and len(recommendations) < MAX_RECOMMENDATIONS:
        retry_target = low_scores[0]
        recommendations.append(
            {
                "type": "retry_mission",
                "title": "Retry quest for higher mastery",
                "targetMissionId": retry_target.missionId,
                "topicTag": None,
                "reason": "Completed quest score is below mastery threshold",
                "priority": len(recommendations) + 1,
            }
        )

    return RecommendationResult(
        recommendations=recommendations[:MAX_RECOMMENDATIONS],
        weak_topics=weak_topics,
        source=source,
    )


def compute_boss_mix_weights(
    payload: BossMixRequest,
    adaptive_model: AdaptiveDifficultyModel | None,
) -> BossMixResult:
    filtered_attempts = _filter_attempts(payload.recentAttempts, payload.difficultyFilter)
    has_any_attempts = any(c.attempts > 0 for c in payload.concepts) or len(filtered_attempts) > 0

    if adaptive_model is None or not has_any_attempts:
        equal_items = [(item.concept, 1.0) for item in payload.concepts]
        return BossMixResult(weights=_normalize_weights(equal_items), source="fallback")

    recent_weights = compute_topic_weights(filtered_attempts) if filtered_attempts else {}
    scored_items: list[tuple[str, float]] = []
    for item in payload.concepts:
        if item.attempts > 0:
            weakness = 1.0 - float(item.accuracy)
            if item.concept in recent_weights:
                weakness = 0.6 * weakness + 0.4 * recent_weights[item.concept]
        elif item.concept in recent_weights:
            weakness = recent_weights[item.concept]
        else:
            weakness = 0.5
        scored_items.append((item.concept, WEIGHT_FLOOR + max(0.0, weakness)))

    return BossMixResult(weights=_normalize_weights(scored_items), source="ml")