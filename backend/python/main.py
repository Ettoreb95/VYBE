import json
import logging
import os
from typing import Any

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from starlette.responses import JSONResponse

from routes.ai_scoring_routes import router as ai_scoring_router
from routes.moderation_routes import router as moderation_router
from routes.recommendation_routes import router as recommendation_router
from routes.shadow_score_routes import router as shadow_score_router
from routes.translation_routes import router as translation_router
from utils.rate_limit import limiter

app = FastAPI(title="VYBE Python Service", version="1.0.0")

# Origini CORS consentite: il sidecar è raggiunto server-to-server dal backend
# Node, quindi in produzione la lista resta vuota salvo necessità esplicite.
_cors_origins = [o.strip() for o in os.getenv("CORS_ALLOW_ORIGINS", "").split(",") if o.strip()]

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("vybe.python")

app.state.limiter = limiter
app.add_middleware(SlowAPIMiddleware)

app.add_exception_handler(
    RateLimitExceeded,
    lambda _request, _exc: JSONResponse(
        status_code=429, content={"success": False, "message": "Rate limit exceeded"}
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def log_event(event: str, **fields: Any) -> None:
    payload = {"event": event, **fields}
    try:
        logger.info(json.dumps(payload, ensure_ascii=False))
    except Exception:
        logger.info("%s %s", event, fields)


@app.middleware("http")
async def request_logging_middleware(request: Request, call_next):
    try:
        response = await call_next(request)
        log_event(
            "request",
            method=request.method,
            path=str(request.url.path),
            status_code=getattr(response, "status_code", None),
        )
        return response
    except Exception as exc:
        log_event("request_error", method=request.method, path=str(request.url.path), error=str(exc))
        raise


@app.get("/health")
def health():
    return {"status": "ok"}

app.include_router(translation_router)
app.include_router(recommendation_router)
app.include_router(ai_scoring_router)
app.include_router(shadow_score_router)
app.include_router(moderation_router)
