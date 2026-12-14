import logging
import math
import os
from pathlib import Path
import sys
import pytest
from fastapi.testclient import TestClient

AI_SERVICE_ROOT = Path(__file__).resolve().parent.parent
if str(AI_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_ROOT))

TEST_TOKEN = "test-internal-token-with-at-least-32-chars-012345"
TEST_API_KEY = "fake-test-api-key-secret-value-9999"
os.environ.setdefault("AI_INTERNAL_TOKEN", TEST_TOKEN)
os.environ.setdefault("AI_ENV", "production")
os.environ.setdefault("AI_PROVIDER", "gemini")
os.environ.setdefault("AI_API_KEY", TEST_API_KEY)
os.environ.setdefault("AI_MODEL", "gemini-3.5-flash-lite")

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402
from app.services.ml.adaptive import (  # noqa: E402
    DEFAULT_MODEL_PATH,
    DIFFICULTIES,
    AdaptiveDifficultyModel,
    AttemptFeatureInput,
    MLModelNotReady,
    extract_features,
    load_adaptive_model,
)
from scripts.train_adaptive_model import train_adaptive_model  # noqa: E402


class _NoopProvider:
    def generate(self, system, messages, max_tokens):  # pragma: no cover
        raise NotImplementedError


def _make_settings() -> Settings:
    return Settings(
        ai_env="production",
        ai_host="127.0.0.1",
        ai_port=8000,
        ai_internal_token=TEST_TOKEN,
        ai_provider="gemini",
        ai_api_key=TEST_API_KEY,
        ai_model="gemini-3.5-flash-lite",
        ai_llm_timeout_seconds=20,
        ai_llm_max_output_tokens=512,
    )


def _make_client(adaptive_model: AdaptiveDifficultyModel | None = None) -> TestClient:
    kwargs: dict[str, object] = {
        "settings": _make_settings(),
        "llm_provider": _NoopProvider(),
        "load_env_file": False,
    }
    if adaptive_model is not None:
        kwargs["adaptive_model"] = adaptive_model
    app = create_app(**kwargs)  # type: ignore[arg-type]
    return TestClient(app, raise_server_exceptions=False)


def _attempt(
    *,
    question_id: str = "q-1",
    topic_tag: str = "loops",
    difficulty: str = "medium",
    is_correct: bool = True,
    time_taken_sec: float = 20.0,
) -> dict[str, object]:
    return {
        "questionId": question_id,
        "topicTag": topic_tag,
        "difficulty": difficulty,
        "isCorrect": is_correct,
        "timeTakenSec": time_taken_sec,
        "createdAt": "2026-12-13T10:00:00Z",
    }


def test_next_difficulty_success_shape_and_step_up() -> None:
    client = _make_client()
    payload = {
        "userId": "user-1",
        "missionId": "mission-4",
        "currentDifficulty": "medium",
        "recentAttempts": [
            _attempt(question_id="q-1", topic_tag="loops", is_correct=True, time_taken_sec=15),
            _attempt(question_id="q-2", topic_tag="arrays", is_correct=True, time_taken_sec=18),
            _attempt(question_id="q-3", topic_tag="loops", is_correct=True, time_taken_sec=12),
        ],
    }
    res = client.post(
        "/internal/adaptive/next-difficulty",
        headers={"X-Internal-Token": TEST_TOKEN},
        json=payload,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    data = body["data"]
    assert data["recommendedDifficulty"] == "hard"
    assert 0.0 <= data["confidence"] <= 1.0
    assert isinstance(data["topicWeights"], dict)
    assert data["topicWeights"]["loops"] == 0.0
    assert isinstance(data["reason"], str) and len(data["reason"]) > 0


def test_next_difficulty_step_down_and_weak_topic_weight() -> None:
    client = _make_client()
    payload = {
        "userId": "user-2",
        "missionId": "mission-5",
        "currentDifficulty": "medium",
        "recentAttempts": [
            _attempt(question_id="q-1", topic_tag="variables", is_correct=True, time_taken_sec=20),
            _attempt(question_id="q-2", topic_tag="closures", is_correct=False, time_taken_sec=75),
            _attempt(question_id="q-3", topic_tag="closures", is_correct=False, time_taken_sec=80),
        ],
    }
    res = client.post(
        "/internal/adaptive/next-difficulty",
        headers={"X-Internal-Token": TEST_TOKEN},
        json=payload,
    )
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["recommendedDifficulty"] == "easy"
    assert data["topicWeights"]["closures"] > data["topicWeights"]["variables"]


@pytest.mark.parametrize("current_diff", ["easy", "medium", "hard"])
def test_cold_start_empty_recent_attempts_for_each_difficulty(current_diff: str) -> None:
    client = _make_client()
    res = client.post(
        "/internal/adaptive/next-difficulty",
        headers={"X-Internal-Token": TEST_TOKEN},
        json={
            "userId": "user-new",
            "missionId": "mission-1",
            "recentAttempts": [],
            "currentDifficulty": current_diff,
        },
    )
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["recommendedDifficulty"] == current_diff
    assert data["confidence"] == 0.5
    assert data["topicWeights"] == {}
    assert data["reason"] == "insufficient_data"


def test_single_attempt_works() -> None:
    client = _make_client()
    res = client.post(
        "/internal/adaptive/next-difficulty",
        headers={"X-Internal-Token": TEST_TOKEN},
        json={
            "userId": "user-single",
            "missionId": "mission-1",
            "recentAttempts": [_attempt(question_id="q-only", topic_tag="variables", is_correct=True)],
            "currentDifficulty": "easy",
        },
    )
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["recommendedDifficulty"] in DIFFICULTIES
    assert 0.0 <= data["confidence"] <= 1.0
    assert data["reason"] in ALLOWED_REASONS


def test_next_difficulty_auth_401() -> None:
    client = _make_client()
    payload = {"userId": "u1", "missionId": "m1", "recentAttempts": []}

    no_tok = client.post("/internal/adaptive/next-difficulty", json=payload)
    assert no_tok.status_code == 401
    assert no_tok.json()["error"]["code"] == "UNAUTHORIZED"

    bad_tok = client.post(
        "/internal/adaptive/next-difficulty",
        headers={"X-Internal-Token": "wrong-token"},
        json=payload,
    )
    assert bad_tok.status_code == 401
    assert bad_tok.json()["error"]["code"] == "UNAUTHORIZED"


@pytest.mark.parametrize(
    "bad_payload",
    [
        {"userId": "   ", "missionId": "m1", "recentAttempts": []},
        {"userId": "u1", "missionId": "", "recentAttempts": []},
        {"userId": "u" * 65, "missionId": "m1", "recentAttempts": []},
        {"userId": "u1", "missionId": "m" * 65, "recentAttempts": []},
        {"userId": "u1", "missionId": "m1", "currentDifficulty": "extreme", "recentAttempts": []},
        {"userId": "u1", "missionId": "m1", "extraField": "nope", "recentAttempts": []},
        {
            "userId": "u1",
            "missionId": "m1",
            "recentAttempts": [_attempt(question_id=" ")],
        },
        {
            "userId": "u1",
            "missionId": "m1",
            "recentAttempts": [_attempt(topic_tag="")],
        },
        {
            "userId": "u1",
            "missionId": "m1",
            "recentAttempts": [_attempt(difficulty="expert")],
        },
        {
            "userId": "u1",
            "missionId": "m1",
            "recentAttempts": [_attempt(is_correct="yes")],  # type: ignore[arg-type]
        },
        {
            "userId": "u1",
            "missionId": "m1",
            "recentAttempts": [_attempt(time_taken_sec=-1)],
        },
        {
            "userId": "u1",
            "missionId": "m1",
            "recentAttempts": [_attempt(time_taken_sec=3601)],
        },
        {
            "userId": "u1",
            "missionId": "m1",
            "recentAttempts": [_attempt(time_taken_sec=True)],  # type: ignore[arg-type]
        },
        {
            "userId": "u1",
            "missionId": "m1",
            "recentAttempts": [{**_attempt(), "extraAttemptField": 1}],
        },
        {
            "userId": "u1",
            "missionId": "m1",
            "recentAttempts": [_attempt(question_id=f"q-{i}") for i in range(51)],
        },
    ],
)
def test_next_difficulty_validation_rules_400(bad_payload: dict[str, object]) -> None:
    client = _make_client()
    res = client.post(
        "/internal/adaptive/next-difficulty",
        headers={"X-Internal-Token": TEST_TOKEN},
        json=bad_payload,
    )
    assert res.status_code == 400
    body = res.json()
    assert body["success"] is False
    assert body["error"]["code"] == "VALIDATION_ERROR"


def test_next_difficulty_rejects_nan_and_infinity() -> None:
    from pydantic import ValidationError
    from app.models.adaptive import NextDifficultyRequest

    for bad_num in (math.nan, math.inf, -math.inf):
        with pytest.raises(ValidationError):
            NextDifficultyRequest(
                userId="u1",
                missionId="m1",
                recentAttempts=[
                    {
                        "questionId": "q1",
                        "topicTag": "loops",
                        "difficulty": "easy",
                        "isCorrect": True,
                        "timeTakenSec": bad_num,
                    }
                ],
            )


def test_next_difficulty_model_not_ready_returns_503() -> None:
    app = create_app(
        settings=_make_settings(),
        llm_provider=_NoopProvider(),
        adaptive_model=None,
        load_env_file=False,
    )
    client = TestClient(app, raise_server_exceptions=False)
    res = client.post(
        "/internal/adaptive/next-difficulty",
        headers={"X-Internal-Token": TEST_TOKEN},
        json={"userId": "u1", "missionId": "m1", "recentAttempts": []},
    )
    assert res.status_code == 503
    body = res.json()
    assert body["success"] is False
    assert body["error"]["code"] == "MODEL_NOT_READY"


def test_load_adaptive_model_missing_file_raises_not_ready(tmp_path: Path) -> None:
    with pytest.raises(MLModelNotReady):
        load_adaptive_model(tmp_path / "does-not-exist.json")


@pytest.mark.parametrize(
    "content",
    [
        "{not-valid-json",
        "[]",
        '{"weights": [[0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]]}',
        '{"classes": ["wrong"], "weights": [[0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]], "bias": [0,0,0]}',
        '{"classes": ["step_down","maintain","step_up"], "weights": [[0,0,0,0,0,0]], "bias": [0,0,0]}',
        '{"classes": ["step_down","maintain","step_up"], "weights": [[0,0],[0,0],[0,0]], "bias": [0,0,0]}',
        '{"classes": ["step_down","maintain","step_up"], "weights": [[0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]], "bias": [0,0]}',
        '{"classes": ["step_down","maintain","step_up"], "weights": [[0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]], "bias": [true,0,0]}',
        '{"classes": ["step_down","maintain","step_up"], "weights": [[NaN,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]], "bias": [0,0,0]}',
    ],
)
def test_load_adaptive_model_invalid_json_or_shape_raises_not_ready_at_startup(
    tmp_path: Path,
    content: str,
) -> None:
    bad_file = tmp_path / "bad_model.json"
    bad_file.write_text(content, encoding="utf-8")
    with pytest.raises(MLModelNotReady):
        load_adaptive_model(bad_file)


def test_committed_adaptive_model_matches_training_script(tmp_path: Path) -> None:
    import json

    artifact = train_adaptive_model(num_samples=600, seed=42)
    regenerated_path = tmp_path / "adaptive_model.json"
    regenerated_path.write_text(json.dumps(artifact, indent=2) + "\n", encoding="utf-8")
    assert regenerated_path.read_text(encoding="utf-8") == DEFAULT_MODEL_PATH.read_text(
        encoding="utf-8"
    )


def test_extract_features_uses_sliding_window_and_recency_decay() -> None:
    older_ignored = [
        AttemptFeatureInput(topic_tag="t", difficulty="medium", is_correct=False, time_taken_sec=90.0)
        for _ in range(3)
    ]
    window_five = [
        AttemptFeatureInput(topic_tag="t", difficulty="medium", is_correct=True, time_taken_sec=10.0)
        for _ in range(5)
    ]
    assert extract_features(older_ignored + window_five, "medium") == extract_features(
        window_five, "medium"
    )

    newer_correct = [
        AttemptFeatureInput(topic_tag="t", difficulty="medium", is_correct=False, time_taken_sec=20.0),
        AttemptFeatureInput(topic_tag="t", difficulty="medium", is_correct=True, time_taken_sec=20.0),
    ]
    older_correct = [
        AttemptFeatureInput(topic_tag="t", difficulty="medium", is_correct=True, time_taken_sec=20.0),
        AttemptFeatureInput(topic_tag="t", difficulty="medium", is_correct=False, time_taken_sec=20.0),
    ]
    assert extract_features(newer_correct, "medium")[0] > extract_features(older_correct, "medium")[0]


ALLOWED_REASONS = {
    "insufficient_data",
    "Strong recent accuracy — stepping up from easy to medium",
    "Strong recent accuracy — stepping up from medium to hard",
    "Low recent accuracy — stepping down from hard to medium",
    "Low recent accuracy — stepping down from medium to easy",
    "Balanced recent performance — maintaining easy difficulty",
    "Balanced recent performance — maintaining medium difficulty",
    "Balanced recent performance — maintaining hard difficulty",
}


def test_order_contract_seven_attempts_only_last_five_matter() -> None:
    last_five = [
        AttemptFeatureInput(topic_tag="loops", difficulty="medium", is_correct=True, time_taken_sec=15.0),
        AttemptFeatureInput(topic_tag="loops", difficulty="medium", is_correct=False, time_taken_sec=25.0),
        AttemptFeatureInput(topic_tag="loops", difficulty="medium", is_correct=True, time_taken_sec=20.0),
        AttemptFeatureInput(topic_tag="loops", difficulty="medium", is_correct=True, time_taken_sec=18.0),
        AttemptFeatureInput(topic_tag="loops", difficulty="medium", is_correct=True, time_taken_sec=12.0),
    ]
    first_two_a = [
        AttemptFeatureInput(topic_tag="vars", difficulty="medium", is_correct=False, time_taken_sec=90.0),
        AttemptFeatureInput(topic_tag="vars", difficulty="medium", is_correct=False, time_taken_sec=80.0),
    ]
    first_two_b = [
        AttemptFeatureInput(topic_tag="vars", difficulty="medium", is_correct=True, time_taken_sec=5.0),
        AttemptFeatureInput(topic_tag="vars", difficulty="medium", is_correct=True, time_taken_sec=5.0),
    ]
    assert extract_features(first_two_a + last_five, "medium") == extract_features(
        first_two_b + last_five, "medium"
    )


def test_order_contract_reversing_mixed_attempts_changes_features() -> None:
    mixed = [
        AttemptFeatureInput(topic_tag="loops", difficulty="medium", is_correct=False, time_taken_sec=60.0),
        AttemptFeatureInput(topic_tag="loops", difficulty="medium", is_correct=False, time_taken_sec=55.0),
        AttemptFeatureInput(topic_tag="loops", difficulty="medium", is_correct=True, time_taken_sec=15.0),
        AttemptFeatureInput(topic_tag="loops", difficulty="medium", is_correct=True, time_taken_sec=12.0),
    ]
    assert extract_features(mixed, "medium") != extract_features(list(reversed(mixed)), "medium")


@pytest.mark.parametrize(
    "current_diff,is_correct",
    [
        ("easy", False),
        ("hard", True),
    ],
)
def test_boundary_difficulties_and_closed_set_reason(
    current_diff: str,
    is_correct: bool,
) -> None:
    client = _make_client()
    res = client.post(
        "/internal/adaptive/next-difficulty",
        headers={"X-Internal-Token": TEST_TOKEN},
        json={
            "userId": "boundary-user-xyz",
            "missionId": "boundary-mission-xyz",
            "currentDifficulty": current_diff,
            "recentAttempts": [
                _attempt(question_id="q-b1", topic_tag="closures", is_correct=is_correct, time_taken_sec=15),
                _attempt(question_id="q-b2", topic_tag="closures", is_correct=is_correct, time_taken_sec=15),
                _attempt(question_id="q-b3", topic_tag="closures", is_correct=is_correct, time_taken_sec=15),
            ],
        },
    )
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["recommendedDifficulty"] in DIFFICULTIES
    assert 0.0 <= data["confidence"] <= 1.0
    assert all(math.isfinite(v) for v in data["topicWeights"].values())
    assert data["reason"] in ALLOWED_REASONS
    assert "boundary-user-xyz" not in data["reason"]
    assert "boundary-mission-xyz" not in data["reason"]
    assert "closures" not in data["reason"]


def test_training_script_is_deterministic_and_meets_quality_threshold() -> None:
    first = train_adaptive_model(num_samples=600, seed=42)
    second = train_adaptive_model(num_samples=600, seed=42)
    assert first == second
    metrics = first["metrics"]
    assert isinstance(metrics, dict)
    assert metrics["eval_accuracy"] >= 0.85


def test_model_prediction_is_deterministic() -> None:
    model = load_adaptive_model()
    attempts = [
        AttemptFeatureInput(topic_tag="loops", difficulty="medium", is_correct=True, time_taken_sec=20.0),
        AttemptFeatureInput(topic_tag="loops", difficulty="medium", is_correct=False, time_taken_sec=45.0),
        AttemptFeatureInput(topic_tag="arrays", difficulty="medium", is_correct=True, time_taken_sec=25.0),
    ]
    pred_a = model.recommend(attempts=attempts, current_difficulty="medium")
    pred_b = model.recommend(attempts=attempts, current_difficulty="medium")
    assert pred_a == pred_b


def test_secrets_and_inputs_never_appear_in_responses_or_logs(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.INFO)
    client = _make_client()
    secret_user = "SECRET_USER_ID_99999"
    secret_mission = "SECRET_MISSION_ID_88888"
    secret_topic = "SECRET_TOPIC_77777"

    res = client.post(
        "/internal/adaptive/next-difficulty",
        headers={"X-Internal-Token": TEST_TOKEN},
        json={
            "userId": secret_user,
            "missionId": secret_mission,
            "currentDifficulty": "medium",
            "recentAttempts": [
                _attempt(question_id="SECRET_Q_66666", topic_tag=secret_topic, is_correct=True)
            ],
        },
    )
    assert res.status_code == 200
    assert TEST_TOKEN not in res.text
    assert TEST_API_KEY not in res.text
    assert secret_user not in res.text
    assert secret_mission not in res.text
    assert "SECRET_Q_66666" not in res.text

    logs = caplog.text
    assert TEST_TOKEN not in logs
    assert TEST_API_KEY not in logs
    assert secret_user not in logs
    assert secret_mission not in logs
    assert secret_topic not in logs
    assert "SECRET_Q_66666" not in logs