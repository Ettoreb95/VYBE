from fastapi.testclient import TestClient

from main import app


def test_ai_detect_returns_expected_shape():
    client = TestClient(app)
    res = client.post("/api/v1/ai-detect", json={"text": "Questo è un testo normale scritto da un utente.", "lang": "it"})
    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    data = body["data"]
    assert set(data.keys()) == {"isAI", "confidence", "signals"}
    assert isinstance(data["isAI"], bool)
    assert 0.0 <= float(data["confidence"]) <= 1.0
    assert isinstance(data["signals"], list)


def test_ai_detect_confidence_higher_for_repetitive_text():
    client = TestClient(app)
    human = "Oggi ho fatto una passeggiata e ho letto un articolo interessante. Mi piace discutere di tecnologia."
    repetitive = ("In conclusione, è importante considerare diversi aspetti. " * 15).strip()

    r1 = client.post("/api/v1/ai-detect", json={"text": human, "lang": "it"}).json()["data"]["confidence"]
    r2 = client.post("/api/v1/ai-detect", json={"text": repetitive, "lang": "it"}).json()["data"]["confidence"]
    assert float(r2) >= float(r1)

