"""
cyberbullying_detector.py
Rilevamento cyberbullismo e hate speech per VYBE

Utilizza un modello BERT fine-tuned per la lingua italiana per classificare
testi come offensivi/cyberbullismo oppure neutri.

Modello primario: Hate-speech-CNERG/dehatebert-mono-italian (HuggingFace)
Fallback: analisi lessicale con dizionario italiano di termini offensivi

API REST esposta:
  POST /ai/cyberbullying   { "text": "...", "user_id": "..." }
  POST /ai/batch-moderate  { "items": [{ "text": "...", "id": "..." }] }
  GET  /ai/health
"""

import os
import logging
from typing import Optional, Tuple
from functools import lru_cache

from flask import Blueprint, request, jsonify

logger = logging.getLogger(__name__)

# Blueprint Flask
cyberbullying_bp = Blueprint("cyberbullying", __name__)


def _env_float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, str(default)))
    except (TypeError, ValueError):
        return default


# Soglie di confidenza (configurabili via env, override per-request con "threshold")
HATE_THRESHOLD_HIGH = _env_float("CYBERBULLY_THRESHOLD", 0.85)  # -> action: hide
HATE_THRESHOLD_MED = _env_float("CYBERBULLY_THRESHOLD_MED", 0.65)  # -> action: flag
HATE_THRESHOLD_LOW = _env_float("CYBERBULLY_THRESHOLD_LOW", 0.45)  # -> action: warn


def resolve_thresholds(threshold: Optional[float] = None) -> Tuple[float, float, float]:
    """
    Ritorna (high, med, low). Se `threshold` è fornito sovrascrive la soglia di
    blocco mantenendo le distanze relative (0.20 / 0.40) della configurazione base.
    """
    if threshold is None:
        return HATE_THRESHOLD_HIGH, HATE_THRESHOLD_MED, HATE_THRESHOLD_LOW
    high = max(0.0, min(1.0, float(threshold)))
    return high, max(0.0, high - 0.20), max(0.0, high - 0.40)

# Dizionario lessicale di fallback (italiano)
OFFENSIVE_LEXICON = {
    "high": [
        "stupido", "idiota", "coglione", "vaffanculo", "figlio di puttana",
        "bastardo", "deficiente", "ritardato", "negro", "frocio", "troia",
        "puttana", "schifoso", "spazzatura umana", "ammazzati",
    ],
    "medium": [
        "cretino", "imbecille", "scemo", "pirla", "str0nzo",
        "inutile", "vergognati", "vai a morire", "rompicoglioni",
    ],
    "low": [
        "sgarbato", "maleducato", "antipatico", "stronzo",
    ],
}


@lru_cache(maxsize=1)
def load_model():
    """
    Carica il modello BERT per hate speech detection.
    Usa lru_cache per caricare il modello una sola volta.
    Ritorna None se transformers non e' disponibile (ambiente dev/test).
    """
    try:
        from transformers import pipeline
        model_name = os.getenv(
            "CYBERBULLYING_MODEL",
            "Hate-speech-CNERG/dehatebert-mono-italian"
        )
        logger.info(f"Caricamento modello: {model_name}")
        classifier = pipeline(
            "text-classification",
            model=model_name,
            truncation=True,
            max_length=512,
        )
        logger.info("Modello caricato con successo")
        return classifier
    except ImportError:
        logger.warning("transformers non disponibile, uso fallback lessicale")
        return None
    except Exception as e:
        logger.error(f"Errore caricamento modello: {e}")
        return None


def lexical_fallback(text: str) -> dict:
    """
    Analisi lessicale di fallback quando il modello AI non e' disponibile.
    """
    text_lower = text.lower()
    score = 0.0
    matched_level = None

    for term in OFFENSIVE_LEXICON["high"]:
        if term in text_lower:
            score = max(score, 0.90)
            matched_level = "high"

    for term in OFFENSIVE_LEXICON["medium"]:
        if term in text_lower:
            score = max(score, 0.70)
            if not matched_level:
                matched_level = "medium"

    for term in OFFENSIVE_LEXICON["low"]:
        if term in text_lower:
            score = max(score, 0.50)
            if not matched_level:
                matched_level = "low"

    is_hate = score >= HATE_THRESHOLD_LOW
    return {
        "is_hate": is_hate,
        "confidence": round(score, 3),
        "method": "lexical_fallback",
        "matched_level": matched_level,
    }


def normalize_leet_speak(text: str) -> str:
    """
    Normalizza varianti leet speak comuni per eludere i filtri.
    Es: v4ffanculo -> vaffanculo
    """
    replacements = {
        "4": "a", "3": "e", "1": "i", "0": "o", "$": "s",
        "@": "a", "!": "i", "5": "s", "7": "t", "8": "b",
    }
    result = text
    for leet, normal in replacements.items():
        result = result.replace(leet, normal)
    return result


def classify_text(text: str, threshold: Optional[float] = None) -> dict:
    """
    Classifica un testo come hate speech / cyberbullismo.
    Prova prima il modello BERT, fallback al sistema lessicale.
    `threshold` sovrascrive la soglia di blocco (hide) se fornito.
    """
    if not text or len(text.strip()) < 3:
        return {"is_hate": False, "confidence": 0.0, "action": "allow", "method": "skip"}

    # Normalizza leet speak prima della classificazione
    normalized = normalize_leet_speak(text)
    thresholds = resolve_thresholds(threshold)

    classifier = load_model()
    if classifier is not None:
        try:
            result = classifier(normalized[:512])[0]
            label = result["label"].upper()
            confidence = round(result["score"], 3)
            is_hate = label in ("HATE", "OFFENSIVE", "1")

            action = determine_action(is_hate, confidence, thresholds)
            return {
                "is_hate": is_hate,
                "confidence": confidence,
                "label": label,
                "action": action,
                "method": "bert_model",
            }
        except Exception as e:
            logger.error(f"Errore classificazione BERT: {e}, uso fallback")

    # Fallback lessicale
    fallback_result = lexical_fallback(normalized)
    fallback_result["action"] = determine_action(
        fallback_result["is_hate"],
        fallback_result["confidence"],
        thresholds,
    )
    return fallback_result


def determine_action(
    is_hate: bool,
    confidence: float,
    thresholds: Optional[Tuple[float, float, float]] = None,
) -> str:
    """
    Determina l'azione da intraprendere in base alla confidenza.
    """
    high, med, low = thresholds if thresholds is not None else resolve_thresholds()
    if not is_hate:
        return "allow"
    if confidence >= high:
        return "hide"
    if confidence >= med:
        return "flag"
    if confidence >= low:
        return "warn"
    return "allow"


# ---- Flask Routes ----

@cyberbullying_bp.route("/cyberbullying", methods=["POST"])
def detect_cyberbullying():
    """
    POST /ai/cyberbullying
    Body: { "text": "...", "user_id": "..." (optional) }
    Response: { "is_hate": bool, "confidence": float, "action": str, "method": str }
    """
    data = request.get_json(silent=True)
    if not data or "text" not in data:
        return jsonify({"error": "Campo 'text' obbligatorio"}), 400

    text = str(data["text"])
    result = classify_text(text, data.get("threshold"))

    logger.info(
        f"[CyberbullyingDetector] user={data.get('user_id', 'anon')} "
        f"action={result['action']} confidence={result['confidence']}"
    )

    return jsonify(result)


@cyberbullying_bp.route("/batch-moderate", methods=["POST"])
def batch_moderate():
    """
    POST /ai/batch-moderate
    Body: { "items": [{ "text": "...", "id": "..." }] }
    Processa fino a 50 testi in batch.
    """
    data = request.get_json(silent=True)
    if not data or "items" not in data:
        return jsonify({"error": "Campo 'items' obbligatorio"}), 400

    items = data["items"][:50]  # max 50 item per request
    threshold = data.get("threshold")
    results = []

    for item in items:
        text = str(item.get("text", ""))
        item_id = item.get("id", "unknown")
        result = classify_text(text, threshold)
        results.append({"id": item_id, **result})

    flagged = sum(1 for r in results if r["action"] != "allow")
    logger.info(f"[BatchModerate] Processati {len(results)} item, {flagged} flaggati")

    return jsonify({"results": results, "total": len(results), "flagged": flagged})


@cyberbullying_bp.route("/health", methods=["GET"])
def health_check():
    """GET /ai/health - Health check del servizio AI"""
    model_loaded = load_model() is not None
    return jsonify({
        "status": "ok",
        "model_loaded": model_loaded,
        "model_type": "bert" if model_loaded else "lexical_fallback",
    })
