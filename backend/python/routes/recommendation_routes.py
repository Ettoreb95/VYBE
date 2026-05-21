import logging
from typing import List, Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

from services.recommendation_service import PostInput, recommendation_service
from utils.rate_limit import limiter

logger = logging.getLogger("vybe.python.routes.recommendation")

router = APIRouter(prefix="/api/v1", tags=["recommendation"])


class PostPayload(BaseModel):
    id: str = Field(..., min_length=1)
    title: str = ""
    body: str = ""
    tags: List[str] = Field(default_factory=list)


class RecommendRequest(BaseModel):
    user_id: str = Field(..., min_length=1)
    posts: List[PostPayload] = Field(default_factory=list)
    user_profile: Optional[str] = None


class RecommendResponseItem(BaseModel):
    id: str
    title: str
    body: str
    tags: List[str]
    score: float


class RecommendResponse(BaseModel):
    success: bool
    data: List[RecommendResponseItem]


@router.post("/recommend", response_model=RecommendResponse)
@limiter.limit("30/minute")
def recommend(payload: RecommendRequest):
    try:
        posts = [
            PostInput(
                id=p.id,
                title=p.title or "",
                body=p.body or "",
                tags=tuple([t for t in (p.tags or []) if t]),
            )
            for p in (payload.posts or [])
        ]
        ranked = recommendation_service.rank_posts(
            user_id=payload.user_id,
            posts=posts,
            user_profile=payload.user_profile,
        )
        return {"success": True, "data": ranked}
    except Exception as exc:
        logger.exception("recommend_failed: %s", str(exc))
        return {"success": True, "data": []}

