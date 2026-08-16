import logging
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

from services.shadow_ml_service import ShadowScoreInput, shadow_ml_service
from utils.rate_limit import limiter

logger = logging.getLogger("vybe.python.routes.shadow_score")

router = APIRouter(prefix="/api/v1", tags=["shadow"])


class ShadowScoreRequest(BaseModel):
    post_length: int = Field(..., ge=0)
    link_count: int = Field(0, ge=0)
    caps_ratio: float = Field(0.0, ge=0.0, le=1.0)
    new_account: bool = False
    report_count: int = Field(0, ge=0)
    user_id: Optional[str] = None


class ShadowScoreEnvelope(BaseModel):
    success: bool
    data: dict


@router.post("/shadow-score", response_model=ShadowScoreEnvelope)
@limiter.limit("60/minute")
def shadow_score(payload: ShadowScoreRequest):
    try:
        features = ShadowScoreInput(
            post_length=payload.post_length,
            link_count=payload.link_count,
            caps_ratio=payload.caps_ratio,
            new_account=payload.new_account,
            report_count=payload.report_count,
        )
        result = shadow_ml_service.score(features)
        return {"success": True, "data": result}
    except Exception as exc:
        logger.exception("shadow_score_failed: %s", str(exc))
        return {"success": True, "data": {"shadowRisk": 0.0, "label": "low", "model": "fallback"}}

