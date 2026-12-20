import pytest
from fastapi.testclient import TestClient

from app.cloud import create_app
from app.config import Settings
from app import main


def test_cloud_routes(tmp_path, monkeypatch):
    with pytest.raises(RuntimeError):
        create_app(tmp_path)
    assets = tmp_path / "assets"
    assets.mkdir()
    (assets / "app.js").write_text("app")
    (tmp_path / "index.html").write_text("hello")
    events = []
    monkeypatch.setattr(main.log, "log", lambda level, message: events.append(message))
    with TestClient(create_app(tmp_path)) as client:
        assert client.get("/").text == client.get("/shop").text == "hello"
        assert client.get("/assets/app.js").text == "app"
        assert client.get("/api/health").json() == {"status": "ok"}
        assert client.get("/api/unknown").status_code == 404
        assert client.get("/.env").status_code == 404
        assert client.post("/api/analyze", json={}).status_code == 422
        assert client.get("/").headers["X-Frame-Options"] == "DENY"
    assert any('"/analyze"' in event for event in events)


def test_render_origin():
    config = Settings(_env_file=None, app_env="production", gemini_api_key="example",
                      allowed_origins=None, render_external_url="https://example.onrender.com/")
    assert config.origins == ["https://example.onrender.com"]
