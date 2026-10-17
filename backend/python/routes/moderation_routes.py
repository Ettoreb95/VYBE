"""
moderation_routes.py
Espone via FastAPI la logica di moderazione contenuta nei blueprint Flask
(cyberbullying + NSFW), in modo che il backend Node possa raggiungerla
tramite PYTHON_SIDECAR_URL.

  POST /ai/cyberbullying
  POST /ai/batch-moderate
  GET  /ai/health
  POST /ai/nsfw/check-url
  GET  /ai/nsfw/health
"""

import logging
from typing import Any, Dict, List, Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

from services.cyberbullying_detector import classify_text, load_model
from services.nsfw_detector import analyze_image_url, load_nudenet

logger = logging.getLogger("vybe.python.routes.moderation")

router = APIRouter(prefix="/ai", tags=["moderation"])

MAX_BATCH_ITEMS = 50


class TextModerationRequest(BaseModel):
    text: str = Field(..., min_length=1)
    user_id: Optional[str] = None
    # Soglia di blocco (0-1); se assente vale CYBERBULLY_THRESHOLD.
    threshold: Optional[float] = Field(default=None, ge=0.0, le=1.0)


class BatchModerationItem(BaseModel):
    id: Optional[str] = None
    text: str


class BatchModerationRequest(BaseModel):
    items: List[BatchModerationItem]
    threshold: Optional[float] = Field(default=None, ge=0.0, le=1.0)


class NsfwUrlRequest(BaseModel):
    image_url: str = Field(..., min_length=1)
    post_id: Optional[str] = None
    user_id: Optional[str] = None
    # Soglia di blocco (0-1); se assente vale NSFW_THRESHOLD.
    threshold: Optional[float] = Field(default=None, ge=0.0, le=1.0)


@router.post("/cyberbullying")
def detect_cyberbullying(payload: TextModerationRequest) -> Dict[str, Any]:
    """Classifica un testo come hate speech / cyberbullismo."""
    result = classify_text(payload.text, payload.threshold)
    logger.info(
        "[Moderation] user=%s action=%s confidence=%s",
        payload.user_id or "anon",
        result.get("action"),
        result.get("confidence"),
    )
    return result


@router.post("/batch-moderate")
def batch_moderate(payload: BatchModerationRequest) -> Dict[str, Any]:
    """Classifica fino a 50 testi in una singola richiesta."""
    items = payload.items[:MAX_BATCH_ITEMS]
    results = [
        {"id": item.id or "unknown", **classify_text(item.text, payload.threshold)}
        for item in items
    ]
    flagged = sum(1 for result in results if result.get("action") != "allow")
    logger.info("[Moderation] batch=%s flagged=%s", len(results), flagged)
    return {"results": results, "total": len(results), "flagged": flagged}


@router.get("/health")
def moderation_health() -> Dict[str, Any]:
    """Health check del servizio di moderazione AI."""
    model_loaded = load_model() is not None
    return {
        "status": "ok",
        "model_loaded": model_loaded,
        "model_type": "bert" if model_loaded else "lexical_fallback",
        "nudenet_available": load_nudenet() is not None,
    }


@router.post("/nsfw/check-url")
def check_nsfw_url(payload: NsfwUrlRequest) -> Dict[str, Any]:
    """Analizza un'immagine da URL per contenuti NSFW."""
    result = analyze_image_url(payload.image_url, payload.threshold)
    logger.info(
        "[Moderation] nsfw post=%s action=%s method=%s",
        payload.post_id or "unknown",
        result.get("action"),
        result.get("method"),
    )
    return result


@router.get("/nsfw/health")
def nsfw_health() -> Dict[str, Any]:
    """Health check del detector NSFW."""
    nudenet_available = load_nudenet() is not None
    return {
        "status": "ok",
        "nudenet_available": nudenet_available,
        "active_detector": "nudenet" if nudenet_available else "none",
    }
