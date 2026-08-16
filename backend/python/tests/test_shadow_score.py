from fastapi.testclient import TestClient

from main import app


def test_shadow_score_returns_expected_shape():
    client = TestClient(app)
    res = client.post(
        "/api/v1/shadow-score",
        json={
            "post_length": 1200,
            "link_count": 3,
            "caps_ratio": 0.3,
            "new_account": True,
            "report_count": 8,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    data = body["data"]
    assert "shadowRisk" in data
    assert "label" in data
    assert "model" in data
    assert 0.0 <= float(data["shadowRisk"]) <= 1.0
    assert data["label"] in {"low", "medium", "high"}


def test_shadow_score_higher_for_risky_features():
    client = TestClient(app)
    low = client.post(
        "/api/v1/shadow-score",
        json={"post_length": 80, "link_count": 0, "caps_ratio": 0.02, "new_account": False, "report_count": 0},
    ).json()["data"]["shadowRisk"]
    high = client.post(
        "/api/v1/shadow-score",
        json={"post_length": 1800, "link_count": 5, "caps_ratio": 0.4, "new_account": True, "report_count": 10},
    ).json()["data"]["shadowRisk"]
    assert float(high) >= float(low)

