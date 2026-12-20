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


def test_local_reader_guard(tmp_path, monkeypatch):
    from app import local_reader
    from unittest.mock import AsyncMock
    from pathlib import Path
    root = tmp_path / "frontend" / "dist"
    (root / "assets").mkdir(parents=True)
    (root / "assets" / "a.js").write_text("app")
    (root / "index.html").write_text("ok")
    monkeypatch.setattr(local_reader, "__file__", str(tmp_path / "backend/app/local_reader.py"))
    monkeypatch.setattr(local_reader, "remote", AsyncMock(return_value={"findings": []}))
    with TestClient(local_reader.factory(), base_url=local_reader.ORIGIN) as client:
        data = {"reviews": "Bright"}
        assert client.post("/api/reviews", json=data).status_code == 403
        assert client.post("/api/reviews", headers={"Origin":"https://other.example"}, json=data).status_code == 403
        assert client.get("/", headers={"Host":"other.example"}).status_code == 400
        assert client.post("/api/reviews", headers={"Origin":local_reader.ORIGIN}, json=data).json() == {"findings":[]}
