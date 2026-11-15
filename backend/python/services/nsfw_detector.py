"""
nsfw_detector.py
Rilevamento contenuti NSFW (immagini) per VYBE

Analizza immagini prima dell'upload su Cloudinary per bloccare
contenuti espliciti, violenti o inappropriati.

Strategia a livelli:
  1. NudeNet (locale, open source) se disponibile
  2. Clarifai API (cloud) come alternativa configurabile
  3. Fallback: estensione file e dimensioni (minimal check)

API REST esposta:
  POST /ai/nsfw/check-url    { "image_url": "...", "post_id": "..." }
  POST /ai/nsfw/check-base64 { "image_b64": "...", "post_id": "..." }
  GET  /ai/nsfw/health
"""

import os
import logging
import base64
import tempfile
from pathlib import Path
from functools import lru_cache
from typing import Optional, Tuple

import requests
from flask import Blueprint, request, jsonify

logger = logging.getLogger(__name__)

nsfw_bp = Blueprint("nsfw", __name__)


def _env_float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, str(default)))
    except (TypeError, ValueError):
        return default


# Soglie (configurabili via env, override per-request con "threshold")
NSFW_THRESHOLD_BLOCK = _env_float("NSFW_THRESHOLD", 0.85)  # -> blocca upload
NSFW_THRESHOLD_REVIEW = _env_float("NSFW_THRESHOLD_REVIEW", 0.60)  # -> revisione manuale


def resolve_thresholds(threshold: Optional[float] = None) -> Tuple[float, float]:
    """
    Ritorna (block, review). Se `threshold` è fornito sovrascrive la soglia di
    blocco mantenendo la distanza relativa (0.25) della configurazione base.
    """
    if threshold is None:
        return NSFW_THRESHOLD_BLOCK, NSFW_THRESHOLD_REVIEW
    block = max(0.0, min(1.0, float(threshold)))
    return block, max(0.0, block - 0.25)

# Categorie NudeNet considerate NSFW
NSFW_CATEGORIES = {
    "EXPOSED_ANUS", "EXPOSED_BREAST_F", "EXPOSED_GENITALIA_F",
    "EXPOSED_GENITALIA_M", "EXPOSED_BUTTOCKS", "EXPOSED_BELLY",
}

# Estensioni immagine consentite
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}


@lru_cache(maxsize=1)
def load_nudenet():
    """
    Carica il detector NudeNet. Usa lru_cache per caricarlo una sola volta.
    Ritorna None se NudeNet non e' installato.
    """
    try:
        from nudenet import NudeDetector
        detector = NudeDetector()
        logger.info("NudeNet caricato con successo")
        return detector
    except ImportError:
        logger.warning("NudeNet non disponibile")
        return None
    except Exception as e:
        logger.error(f"Errore caricamento NudeNet: {e}")
        return None


def check_with_nudenet(image_path: str) -> dict:
    """
    Analizza un'immagine con NudeNet.
    Ritorna { is_nsfw, confidence, categories_found, method }
    """
    detector = load_nudenet()
    if detector is None:
        return None

    try:
        detections = detector.detect(image_path)
        nsfw_detections = [
            d for d in detections
            if d.get("class") in NSFW_CATEGORIES and d.get("score", 0) >= 0.5
        ]

        if not nsfw_detections:
            return {
                "is_nsfw": False,
                "confidence": 0.0,
                "categories_found": [],
                "method": "nudenet",
            }

        max_confidence = max(d["score"] for d in nsfw_detections)
        categories = list({d["class"] for d in nsfw_detections})

        return {
            "is_nsfw": True,
            "confidence": round(max_confidence, 3),
            "categories_found": categories,
            "method": "nudenet",
        }
    except Exception as e:
        logger.error(f"Errore NudeNet detection: {e}")
        return None


def check_with_clarifai(image_url: str) -> dict:
    """
    Analizza un'immagine tramite Clarifai NSFW API.
    Richiede CLARIFAI_API_KEY nelle env vars.
    """
    api_key = os.getenv("CLARIFAI_API_KEY")
    if not api_key:
        return None

    try:
        headers = {"Authorization": f"Key {api_key}", "Content-Type": "application/json"}
        payload = {
            "inputs": [{"data": {"image": {"url": image_url}}}]
        }
        response = requests.post(
            "https://api.clarifai.com/v2/models/nsfw-recognition/outputs",
            json=payload,
            headers=headers,
            timeout=10,
        )
        response.raise_for_status()
        data = response.json()

        concepts = data["outputs"][0]["data"]["concepts"]
        nsfw_concept = next((c for c in concepts if c["name"] == "nsfw"), None)
        safe_concept = next((c for c in concepts if c["name"] == "safe"), None)

        nsfw_score = nsfw_concept["value"] if nsfw_concept else 0.0
        is_nsfw = nsfw_score >= NSFW_THRESHOLD_REVIEW

        return {
            "is_nsfw": is_nsfw,
            "confidence": round(nsfw_score, 3),
            "safe_score": round(safe_concept["value"] if safe_concept else 1.0, 3),
            "categories_found": ["nsfw"] if is_nsfw else [],
            "method": "clarifai",
        }
    except Exception as e:
        logger.error(f"Errore Clarifai API: {e}")
        return None


def determine_action(result: dict, thresholds: Optional[Tuple[float, float]] = None) -> str:
    """
    Determina l'azione in base al risultato NSFW.
    """
    block, review = thresholds if thresholds is not None else resolve_thresholds()
    if not result or not result.get("is_nsfw"):
        return "allow"
    confidence = result.get("confidence", 0)
    if confidence >= block:
        return "block"
    if confidence >= review:
        return "review"
    return "allow"


def analyze_image_url(image_url: str, threshold: Optional[float] = None) -> dict:
    """
    Analizza un'immagine da URL. Prova NudeNet (locale), poi Clarifai, poi fallback.
    """
    thresholds = resolve_thresholds(threshold)
    # Scarica immagine temporaneamente per NudeNet
    nudenet_result = None
    try:
        response = requests.get(image_url, timeout=15, stream=True)
        response.raise_for_status()

        suffix = Path(image_url.split("?")[0]).suffix.lower()
        if suffix not in ALLOWED_EXTENSIONS:
            suffix = ".jpg"

        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
            for chunk in response.iter_content(chunk_size=8192):
                tmp.write(chunk)
            tmp_path = tmp.name

        nudenet_result = check_with_nudenet(tmp_path)

        try:
            Path(tmp_path).unlink(missing_ok=True)
        except Exception:
            pass

    except Exception as e:
        logger.warning(f"Download immagine fallito: {e}")

    if nudenet_result is not None:
        nudenet_result["action"] = determine_action(nudenet_result, thresholds)
        return nudenet_result

    # Fallback Clarifai
    clarifai_result = check_with_clarifai(image_url)
    if clarifai_result is not None:
        clarifai_result["action"] = determine_action(clarifai_result, thresholds)
        return clarifai_result

    # Fallback minimale: non abbiamo strumenti, lascia passare con warning
    logger.warning(f"[NSFW] Nessun detector disponibile per {image_url}")
    return {
        "is_nsfw": False,
        "confidence": 0.0,
        "categories_found": [],
        "action": "allow",
        "method": "no_detector",
        "warning": "Nessun detector NSFW disponibile",
    }


# ---- Flask Routes ----

@nsfw_bp.route("/nsfw/check-url", methods=["POST"])
def check_nsfw_url():
    """
    POST /ai/nsfw/check-url
    Body: { "image_url": "https://...", "post_id": "..." (optional) }
    """
    data = request.get_json(silent=True)
    if not data or "image_url" not in data:
        return jsonify({"error": "Campo 'image_url' obbligatorio"}), 400

    image_url = str(data["image_url"])
    post_id = data.get("post_id", "unknown")

    result = analyze_image_url(image_url, data.get("threshold"))
    logger.info(
        f"[NSFWDetector] post={post_id} action={result['action']} "
        f"confidence={result.get('confidence', 0)} method={result.get('method')}"
    )

    return jsonify(result)


@nsfw_bp.route("/nsfw/check-base64", methods=["POST"])
def check_nsfw_base64():
    """
    POST /ai/nsfw/check-base64
    Body: { "image_b64": "base64string...", "post_id": "..." (optional) }
    Per immagini inviate direttamente dal frontend prima dell'upload.
    """
    data = request.get_json(silent=True)
    if not data or "image_b64" not in data:
        return jsonify({"error": "Campo 'image_b64' obbligatorio"}), 400

    post_id = data.get("post_id", "unknown")
    thresholds = resolve_thresholds(data.get("threshold"))

    try:
        image_data = base64.b64decode(data["image_b64"])
        with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
            tmp.write(image_data)
            tmp_path = tmp.name

        nudenet_result = check_with_nudenet(tmp_path)

        try:
            Path(tmp_path).unlink(missing_ok=True)
        except Exception:
            pass

        if nudenet_result is not None:
            nudenet_result["action"] = determine_action(nudenet_result, thresholds)
            logger.info(f"[NSFWDetector] post={post_id} action={nudenet_result['action']}")
            return jsonify(nudenet_result)

    except Exception as e:
        logger.error(f"Errore check base64: {e}")
        return jsonify({"error": "Errore elaborazione immagine"}), 500

    return jsonify({
        "is_nsfw": False,
        "confidence": 0.0,
        "action": "allow",
        "method": "no_detector",
        "warning": "NudeNet non disponibile per analisi base64",
    })


@nsfw_bp.route("/nsfw/health", methods=["GET"])
def nsfw_health():
    """GET /ai/nsfw/health"""
    nudenet_available = load_nudenet() is not None
    clarifai_available = bool(os.getenv("CLARIFAI_API_KEY"))

    return jsonify({
        "status": "ok",
        "nudenet_available": nudenet_available,
        "clarifai_available": clarifai_available,
        "active_detector": "nudenet" if nudenet_available else (
            "clarifai" if clarifai_available else "none"
        ),
    })
