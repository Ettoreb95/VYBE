import pytest
from fastapi.testclient import TestClient

from main import app


@pytest.fixture(autouse=True)
def _disable_sentence_transformers(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("VYBE_DISABLE_SENTENCE_TRANSFORMERS", "1")
    yield
    monkeypatch.delenv("VYBE_DISABLE_SENTENCE_TRANSFORMERS", raising=False)


def test_recommendation_ranks_posts():
    client = TestClient(app)
    payload = {
        "user_id": "u1",
        "user_profile": "fastapi python backend",
        "posts": [
            {"id": "p1", "title": "React hooks", "body": "frontend state management", "tags": ["react"]},
            {"id": "p2", "title": "FastAPI tips", "body": "python backend routing", "tags": ["python", "fastapi"]},
            {"id": "p3", "title": "Redis caching", "body": "node backend cache", "tags": ["redis", "node"]},
        ],
    }
    res = client.post("/api/v1/recommend", json=payload)
    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    assert len(body["data"]) == 3
    assert body["data"][0]["id"] == "p2"
    scores = [x["score"] for x in body["data"]]
    assert scores == sorted(scores, reverse=True)
