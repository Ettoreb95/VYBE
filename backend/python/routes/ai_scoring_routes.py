import logging
from typing import Any, Dict, List, Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

from services.ai_scoring_service import score_ai_content_dict
from utils.rate_limit import limiter

logger = logging.getLogger("vybe.python.routes.ai_scoring")

router = APIRouter(prefix="/api/v1", tags=["ai"])


class AiDetectRequest(BaseModel):
    text: str = Field(..., min_length=1)
    lang: Optional[str] = "auto"


class AiDetectResponse(BaseModel):
    isAI: bool
    confidence: float
    signals: List[Dict[str, Any]]


class AiDetectEnvelope(BaseModel):
    success: bool
    data: AiDetectResponse


@router.post("/ai-detect", response_model=AiDetectEnvelope)
@limiter.limit("60/minute")
def ai_detect(payload: AiDetectRequest):
    try:
        result = score_ai_content_dict(payload.text, payload.lang or "auto")
        return {"success": True, "data": result}
    except Exception as exc:
        logger.exception("ai_detect_failed: %s", str(exc))
        return {"success": True, "data": {"isAI": False, "confidence": 0.0, "signals": []}}

