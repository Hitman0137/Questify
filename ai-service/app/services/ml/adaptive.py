from dataclasses import dataclass
import json
import math
from pathlib import Path
from typing import Literal

DifficultyLevel = Literal["easy", "medium", "hard"]
DIFFICULTIES: tuple[DifficultyLevel, ...] = ("easy", "medium", "hard")
DIFFICULTY_TO_INDEX: dict[str, int] = {"easy": 0, "medium": 1, "hard": 2}
ACTION_CLASSES: tuple[str, ...] = ("step_down", "maintain", "step_up")
NUM_FEATURES = 6
SLIDING_WINDOW_SIZE = 5
RECENCY_DECAY = 0.75
MAX_TIME_NORM_SEC = 120.0
DEFAULT_MODEL_PATH = Path(__file__).resolve().parent / "adaptive_model.json"


class MLModelError(Exception):
    """Base error for ML inference and loading failures."""


class MLModelNotReady(MLModelError):
    """Raised when the adaptive model artifact is missing, invalid, or unloaded."""


class MLBadInput(MLModelError):
    """Raised when ML feature extraction receives invalid numerical inputs."""


@dataclass(frozen=True)
class AttemptFeatureInput:
    topic_tag: str
    difficulty: DifficultyLevel
    is_correct: bool
    time_taken_sec: float


@dataclass(frozen=True)
class AdaptivePrediction:
    recommended_difficulty: DifficultyLevel
    confidence: float
    topic_weights: dict[str, float]
    reason: str


def _softmax(logits: list[float]) -> list[float]:
    max_logit = max(logits)
    exps = [math.exp(val - max_logit) for val in logits]
    total = sum(exps)
    if total <= 0.0 or not math.isfinite(total):
        return [1.0 / len(logits)] * len(logits)
    return [val / total for val in exps]


def extract_features(
    attempts: list[AttemptFeatureInput],
    current_difficulty: DifficultyLevel,
) -> list[float]:
    """Extract fixed-order numeric features using a sliding window and recency decay."""
    if not attempts:
        raise MLBadInput("At least one attempt is required for feature extraction")

    window = attempts[-SLIDING_WINDOW_SIZE:]
    weighted_correct = 0.0
    weighted_time = 0.0
    total_weight = 0.0

    for idx, attempt in enumerate(reversed(window)):
        if not math.isfinite(attempt.time_taken_sec) or attempt.time_taken_sec < 0:
            raise MLBadInput("Attempt time_taken_sec must be finite and non-negative")
        weight = RECENCY_DECAY**idx
        total_weight += weight
        if attempt.is_correct:
            weighted_correct += weight
        weighted_time += weight * min(attempt.time_taken_sec, MAX_TIME_NORM_SEC)

    weighted_accuracy = weighted_correct / total_weight
    avg_time_norm = (weighted_time / total_weight) / MAX_TIME_NORM_SEC
    speed_score = max(0.0, 1.0 - avg_time_norm)

    last_two = window[-2:] if len(window) >= 2 else []
    last_two_correct = 1.0 if (len(last_two) == 2 and all(a.is_correct for a in last_two)) else 0.0
    last_two_wrong = 1.0 if (len(last_two) == 2 and all(not a.is_correct for a in last_two)) else 0.0
    attempt_count_norm = min(len(window), SLIDING_WINDOW_SIZE) / float(SLIDING_WINDOW_SIZE)
    current_diff_norm = DIFFICULTY_TO_INDEX[current_difficulty] / 2.0

    return [
        weighted_accuracy,
        last_two_correct,
        last_two_wrong,
        attempt_count_norm,
        speed_score,
        current_diff_norm,
    ]


def compute_topic_weights(attempts: list[AttemptFeatureInput]) -> dict[str, float]:
    """Compute per-topic priority weights (higher = lower recency-weighted accuracy)."""
    stats: dict[str, list[float]] = {}
    for idx, attempt in enumerate(reversed(attempts)):
        weight = RECENCY_DECAY**idx
        bucket = stats.setdefault(attempt.topic_tag, [0.0, 0.0])
        bucket[0] += weight
        if attempt.is_correct:
            bucket[1] += weight

    scored = {
        tag: round(max(0.0, min(1.0, 1.0 - (correct / total))), 4)
        for tag, (total, correct) in stats.items()
        if total > 0.0
    }
    return dict(sorted(scored.items(), key=lambda item: (-item[1], item[0])))


class AdaptiveDifficultyModel:
    """Multinomial logistic difficulty-step classifier loaded from JSON weights."""

    def __init__(
        self,
        *,
        weights: list[list[float]],
        bias: list[float],
        version: str = "1.0.0",
    ) -> None:
        if len(weights) != len(ACTION_CLASSES) or len(bias) != len(ACTION_CLASSES):
            raise MLModelNotReady("Model weights shape is invalid")
        if any(len(row) != NUM_FEATURES for row in weights):
            raise MLModelNotReady("Model feature dimension is invalid")
        if any(not math.isfinite(v) for row in weights for v in row) or any(
            not math.isfinite(b) for b in bias
        ):
            raise MLModelNotReady("Model parameters must be finite")
        self._weights = weights
        self._bias = bias
        self.version = version

    def predict_action(self, features: list[float]) -> tuple[str, float]:
        if len(features) != len(self._weights[0]):
            raise MLBadInput("Feature vector length mismatch")
        logits = [
            sum(w * x for w, x in zip(row, features)) + b
            for row, b in zip(self._weights, self._bias)
        ]
        probs = _softmax(logits)
        best_idx = max(range(len(probs)), key=lambda i: probs[i])
        return ACTION_CLASSES[best_idx], round(probs[best_idx], 4)

    def recommend(
        self,
        *,
        attempts: list[AttemptFeatureInput],
        current_difficulty: DifficultyLevel,
    ) -> AdaptivePrediction:
        if not attempts:
            return AdaptivePrediction(
                recommended_difficulty=current_difficulty,
                confidence=0.5,
                topic_weights={},
                reason="insufficient_data",
            )

        features = extract_features(attempts, current_difficulty)
        action, confidence = self.predict_action(features)
        topic_weights = compute_topic_weights(attempts)

        cur_idx = DIFFICULTY_TO_INDEX[current_difficulty]
        if action == "step_up" and cur_idx < 2:
            next_diff = DIFFICULTIES[cur_idx + 1]
            reason = f"Strong recent accuracy — stepping up from {current_difficulty} to {next_diff}"
        elif action == "step_down" and cur_idx > 0:
            next_diff = DIFFICULTIES[cur_idx - 1]
            reason = f"Low recent accuracy — stepping down from {current_difficulty} to {next_diff}"
        else:
            next_diff = current_difficulty
            reason = f"Balanced recent performance — maintaining {current_difficulty} difficulty"

        return AdaptivePrediction(
            recommended_difficulty=next_diff,
            confidence=confidence,
            topic_weights=topic_weights,
            reason=reason,
        )


def _parse_finite_float(value: object) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise MLModelNotReady("Model parameter must be numeric")
    parsed = float(value)
    if not math.isfinite(parsed):
        raise MLModelNotReady("Model parameter must be finite")
    return parsed


def load_adaptive_model(model_path: Path | None = None) -> AdaptiveDifficultyModel:
    """Load and validate adaptive logistic regression weights from a safe JSON artifact."""
    path = model_path or DEFAULT_MODEL_PATH
    if not path.exists() or not path.is_file():
        raise MLModelNotReady("Adaptive model artifact not found")
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(raw, dict):
            raise MLModelNotReady("Adaptive model artifact must be a JSON object")
        if "weights" not in raw or "bias" not in raw or "classes" not in raw:
            raise MLModelNotReady("Adaptive model artifact missing required keys")
        if raw["classes"] != list(ACTION_CLASSES):
            raise MLModelNotReady("Adaptive model classes mismatch")
        weights = raw["weights"]
        bias = raw["bias"]
        version = str(raw.get("version", "1.0.0"))
        if (
            not isinstance(weights, list)
            or not isinstance(bias, list)
            or len(weights) != len(ACTION_CLASSES)
            or len(bias) != len(ACTION_CLASSES)
            or any(not isinstance(row, list) or len(row) != NUM_FEATURES for row in weights)
        ):
            raise MLModelNotReady("Adaptive model artifact has invalid structure")
        parsed_weights = [[_parse_finite_float(v) for v in row] for row in weights]
        parsed_bias = [_parse_finite_float(v) for v in bias]
    except MLModelNotReady:
        raise
    except Exception as exc:
        raise MLModelNotReady("Failed to load adaptive model artifact") from exc

    return AdaptiveDifficultyModel(
        weights=parsed_weights,
        bias=parsed_bias,
        version=version,
    )