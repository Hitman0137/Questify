import os
import sys
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

AI_SERVICE_ROOT = Path(__file__).resolve().parent.parent
if str(AI_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_ROOT))

TEST_TOKEN = "test-internal-token-with-at-least-32-chars-012345"
os.environ.setdefault("AI_INTERNAL_TOKEN", TEST_TOKEN)
os.environ.setdefault("AI_ENV", "production")

from app.config import Settings, load_settings  # noqa: E402
from app.main import create_app  # noqa: E402


@pytest.fixture
def prod_client() -> TestClient:
    settings = Settings(
        ai_env="production",
        ai_host="127.0.0.1",
        ai_port=8000,
        ai_internal_token=TEST_TOKEN,
    )
    app = create_app(settings=settings, load_env_file=False)
    return TestClient(app, raise_server_exceptions=False)


def test_health_returns_200_without_token(prod_client: TestClient) -> None:
    res = prod_client.get("/health")
    assert res.status_code == 200
    assert res.json() == {
        "status": "ok",
        "service": "questify-ai",
        "version": "0.1.0",
    }


def test_internal_ping_missing_token_returns_401(prod_client: TestClient) -> None:
    res = prod_client.get("/internal/ping")
    assert res.status_code == 401
    body = res.json()
    assert body["success"] is False
    assert body["error"]["code"] == "UNAUTHORIZED"


def test_internal_ping_wrong_token_returns_401(prod_client: TestClient) -> None:
    res = prod_client.get("/internal/ping", headers={"X-Internal-Token": "wrong-token"})
    assert res.status_code == 401
    body = res.json()
    assert body["success"] is False
    assert body["error"]["code"] == "UNAUTHORIZED"


def test_internal_ping_valid_token_returns_200(prod_client: TestClient) -> None:
    res = prod_client.get("/internal/ping", headers={"X-Internal-Token": TEST_TOKEN})
    assert res.status_code == 200
    assert res.json() == {"success": True, "data": {"pong": True}}


def test_unknown_route_returns_404_uniform_shape(prod_client: TestClient) -> None:
    res = prod_client.get("/does-not-exist")
    assert res.status_code == 404
    body = res.json()
    assert body["success"] is False
    assert body["error"]["code"] == "NOT_FOUND"


def test_wrong_method_returns_uniform_error_shape(prod_client: TestClient) -> None:
    res = prod_client.post("/health")
    assert res.status_code == 405
    body = res.json()
    assert body["success"] is False
    assert body["error"]["code"] == "METHOD_NOT_ALLOWED"


def test_startup_refuses_missing_or_short_token(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("AI_INTERNAL_TOKEN", raising=False)
    with pytest.raises(RuntimeError) as missing_exc:
        load_settings(load_env_file=False)
    assert "32" in str(missing_exc.value)

    short_secret = "too-short-secret"
    monkeypatch.setenv("AI_INTERNAL_TOKEN", short_secret)
    with pytest.raises(RuntimeError) as short_exc:
        create_app(load_env_file=False)
    assert short_secret not in str(short_exc.value)


def test_docs_enabled_only_in_development() -> None:
    prod_app = create_app(
        settings=Settings(
            ai_env="production",
            ai_host="127.0.0.1",
            ai_port=8000,
            ai_internal_token=TEST_TOKEN,
        ),
        load_env_file=False,
    )
    dev_app = create_app(
        settings=Settings(
            ai_env="development",
            ai_host="127.0.0.1",
            ai_port=8000,
            ai_internal_token=TEST_TOKEN,
        ),
        load_env_file=False,
    )

    assert TestClient(prod_app).get("/docs").status_code == 404
    assert TestClient(dev_app).get("/docs").status_code == 200


def test_500_response_has_no_traceback_or_token() -> None:
    settings = Settings(
        ai_env="production",
        ai_host="127.0.0.1",
        ai_port=8000,
        ai_internal_token=TEST_TOKEN,
    )
    app = create_app(settings=settings, load_env_file=False)

    @app.get("/_test_boom")
    def _test_boom() -> None:
        raise RuntimeError(f"boom with {TEST_TOKEN}")

    client = TestClient(app, raise_server_exceptions=False)
    res = client.get("/_test_boom")
    assert res.status_code == 500
    assert "Traceback" not in res.text
    assert TEST_TOKEN not in res.text
    body = res.json()
    assert body["success"] is False
    assert body["error"]["code"] == "INTERNAL_ERROR"
