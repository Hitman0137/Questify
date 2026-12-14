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
from app.services.ml.adaptive import load_adaptive_model  # noqa: E402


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


def _make_client(*, with_model: bool = True) -> TestClient:
    model = load_adaptive_model() if with_model else None
    app = create_app(
        settings=_make_settings(),
        llm_provider=_NoopProvider(),
        adaptive_model=model,
        load_env_file=False,
    )
    return TestClient(app, raise_server_exceptions=False)


def _attempt(
    *,
    topic_tag: str = "loops",
    difficulty: str = "easy",
    is_correct: bool = False,
    time_taken_sec: float = 20.0,
) -> dict[str, object]:
    return {
        "questionId": "q-1",
        "topicTag": topic_tag,
        "difficulty": difficulty,
        "isCorrect": is_correct,
        "timeTakenSec": time_taken_sec,
        "createdAt": "2026-12-14T10:00:00Z",
    }


def test_recommendations_normal_case() -> None:
    client = _make_client(with_model=True)
    res = client.post(
        "/internal/recommendations",
        headers={"X-Internal-Token": TEST_TOKEN},
        json={
            "userId": "user-1",
            "completedMissions": ["m1", "m2"],
            "unlockedMissions": ["m1", "m2", "m3"],
            "topicStats": [
                {"topicTag": "loops", "accuracy": 0.4, "attempts": 5},
                {"topicTag": "variables", "accuracy": 0.9, "attempts": 6},
            ],
            "missionScores": [{"missionId": "m2", "score": 62}],
            "recentAttempts": [_attempt(topic_tag="loops", difficulty="easy", is_correct=False)],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    data = body["data"]
    assert data["source"] == "ml"
    assert len(data["weakTopics"]) == 1
    assert data["weakTopics"][0]["topicTag"] == "loops"
    types = [item["type"] for item in data["recommendations"]]
    assert types == ["review_topic", "next_mission", "retry_mission"]


def test_recommendations_empty_new_learner() -> None:
    client = _make_client(with_model=True)
    res = client.post(
        "/internal/recommendations",
        headers={"X-Internal-Token": TEST_TOKEN},
        json={
            "userId": "new-learner",
            "completedMissions": [],
            "unlockedMissions": ["m1"],
            "topicStats": [],
        },
    )
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["source"] == "fallback"
    assert data["weakTopics"] == []
    assert len(data["recommendations"]) == 1
    assert data["recommendations"][0]["type"] == "next_mission"
    assert data["recommendations"][0]["targetMissionId"] == "m1"


def test_recommendations_fallback_when_model_unavailable() -> None:
    client = _make_client(with_model=False)
    res = client.post(
        "/internal/recommendations",
        headers={"X-Internal-Token": TEST_TOKEN},
        json={
            "userId": "user-1",
            "completedMissions": ["m1"],
            "unlockedMissions": ["m1", "m2"],
            "topicStats": [{"topicTag": "arrays", "accuracy": 0.5, "attempts": 4}],
            "recentAttempts": [_attempt(topic_tag="arrays", is_correct=False)],
        },
    )
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["source"] == "fallback"
    assert data["weakTopics"][0]["topicTag"] == "arrays"


def test_recommendations_easy_filter_uses_attempt_difficulty() -> None:
    client = _make_client(with_model=True)
    payload = {
        "userId": "user-filter",
        "completedMissions": [],
        "unlockedMissions": ["m1"],
        "topicStats": [{"topicTag": "loops", "accuracy": 0.5, "attempts": 4}],
        "recentAttempts": [
            _attempt(topic_tag="loops", difficulty="hard", is_correct=False),
            _attempt(topic_tag="loops", difficulty="easy", is_correct=True),
        ],
        "difficultyFilter": "easy",
    }
    res = client.post(
        "/internal/recommendations",
        headers={"X-Internal-Token": TEST_TOKEN},
        json=payload,
    )
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["source"] == "ml"
    # Only the easy attempt (is_correct=True -> recent_weight=0.0) is included
    assert data["weakTopics"][0]["priority"] == round(0.6 * 0.5 + 0.4 * 0.0, 4)


def test_boss_mix_weights_sum_to_one_weakest_highest_and_floor() -> None:
    client = _make_client(with_model=True)
    res = client.post(
        "/internal/recommendations/boss-mix",
        headers={"X-Internal-Token": TEST_TOKEN},
        json={
            "concepts": [
                {"concept": "variables", "attempts": 5, "accuracy": 1.0},
                {"concept": "conditionals", "attempts": 4, "accuracy": 0.75},
                {"concept": "loops", "attempts": 6, "accuracy": 0.2},
            ]
        },
    )
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["source"] == "ml"
    weights = data["weights"]
    assert [w["concept"] for w in weights] == ["loops", "conditionals", "variables"]
    total = sum(w["weight"] for w in weights)
    assert abs(total - 1.0) <= 1e-9
    assert all(w["weight"] > 0.0 for w in weights)


def test_boss_mix_weights_deterministic() -> None:
    client = _make_client(with_model=True)
    payload = {
        "concepts": [
            {"concept": "variables", "attempts": 3, "accuracy": 0.8},
            {"concept": "loops", "attempts": 5, "accuracy": 0.3},
        ],
        "recentAttempts": [_attempt(topic_tag="loops", difficulty="easy", is_correct=False)],
    }
    r1 = client.post("/internal/recommendations/boss-mix", headers={"X-Internal-Token": TEST_TOKEN}, json=payload)
    r2 = client.post("/internal/recommendations/boss-mix", headers={"X-Internal-Token": TEST_TOKEN}, json=payload)
    assert r1.json() == r2.json()


@pytest.mark.parametrize("with_model,attempts", [(False, 5), (True, 0)])
def test_boss_mix_equal_weights_default_on_no_data_or_model_down(
    with_model: bool,
    attempts: int,
) -> None:
    client = _make_client(with_model=with_model)
    res = client.post(
        "/internal/recommendations/boss-mix",
        headers={"X-Internal-Token": TEST_TOKEN},
        json={
            "concepts": [
                {"concept": "variables", "attempts": attempts, "accuracy": 0.2},
                {"concept": "loops", "attempts": attempts, "accuracy": 0.9},
                {"concept": "strings", "attempts": attempts, "accuracy": 0.5},
            ]
        },
    )
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["source"] == "fallback"
    weights = [w["weight"] for w in data["weights"]]
    assert abs(sum(weights) - 1.0) <= 1e-9
    assert max(weights) - min(weights) <= 1e-6


@pytest.mark.parametrize(
    "path,payload",
    [
        ("/internal/recommendations", {"userId": "u1"}),
        ("/internal/recommendations/boss-mix", {"concepts": [{"concept": "loops", "attempts": 1, "accuracy": 0.5}]}),
    ],
)
def test_recommendations_auth_401(path: str, payload: dict[str, object]) -> None:
    client = _make_client(with_model=True)
    no_tok = client.post(path, json=payload)
    assert no_tok.status_code == 401
    assert no_tok.json()["error"]["code"] == "UNAUTHORIZED"

    bad_tok = client.post(path, headers={"X-Internal-Token": "wrong"}, json=payload)
    assert bad_tok.status_code == 401
    assert bad_tok.json()["error"]["code"] == "UNAUTHORIZED"


@pytest.mark.parametrize(
    "path,bad_payload",
    [
        ("/internal/recommendations", {"userId": "   "}),
        ("/internal/recommendations", {"userId": "u1", "extra": 1}),
        ("/internal/recommendations", {"userId": "u1", "difficultyFilter": "hard"}),
        ("/internal/recommendations", {"userId": "u1", "topicStats": [{"topicTag": "loops", "accuracy": 1.5, "attempts": 1}]}),
        ("/internal/recommendations", {"userId": "u1", "topicStats": [{"topicTag": "loops", "accuracy": True, "attempts": 1}]}),
        ("/internal/recommendations", {"userId": "u1", "topicStats": [{"topicTag": "loops", "accuracy": 0.5, "attempts": True}]}),
        ("/internal/recommendations/boss-mix", {"concepts": []}),
        ("/internal/recommendations/boss-mix", {"concepts": [{"concept": " ", "attempts": 1, "accuracy": 0.5}]}),
        ("/internal/recommendations/boss-mix", {"concepts": [{"concept": "loops", "attempts": -1, "accuracy": 0.5}]}),
        ("/internal/recommendations/boss-mix", {"concepts": [{"concept": "loops", "attempts": 1, "accuracy": 0.5}], "userId": "no-pii"}),
    ],
)
def test_recommendations_validation_400(path: str, bad_payload: dict[str, object]) -> None:
    client = _make_client(with_model=True)
    res = client.post(path, headers={"X-Internal-Token": TEST_TOKEN}, json=bad_payload)
    assert res.status_code == 400
    assert res.json()["error"]["code"] == "VALIDATION_ERROR"


def test_recommendations_reject_nan_and_inf() -> None:
    from pydantic import ValidationError
    from app.models.recommendations import ConceptStat

    for bad_val in (math.nan, math.inf, -math.inf):
        with pytest.raises(ValidationError):
            ConceptStat(concept="loops", attempts=1, accuracy=bad_val)


def test_privacy_no_user_id_or_secrets_in_responses_or_logs(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.INFO)
    client = _make_client(with_model=True)
    secret_user = "PRIVATE_USER_ID_98765"
    res = client.post(
        "/internal/recommendations",
        headers={"X-Internal-Token": TEST_TOKEN},
        json={
            "userId": secret_user,
            "completedMissions": [],
            "unlockedMissions": ["m1"],
            "topicStats": [{"topicTag": "loops", "accuracy": 0.4, "attempts": 3}],
        },
    )
    assert res.status_code == 200
    assert secret_user not in res.text
    assert TEST_TOKEN not in res.text
    assert TEST_API_KEY not in res.text
    assert secret_user not in caplog.text
    assert TEST_TOKEN not in caplog.text
    assert TEST_API_KEY not in caplog.text