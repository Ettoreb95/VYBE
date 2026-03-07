from fastapi import APIRouter, Header, Query, HTTPException
from pydantic import BaseModel
from services.thread_translator import translate_thread
from utils.language_detector import detect_from_browser
import config


router = APIRouter(prefix="/api/translate")


class LanguagePayload(BaseModel):
    lang: str


@router.get("/thread/{thread_id}")
def get_thread_translation(
    thread_id: str,
    lang: str | None = Query(default=None),
    accept_language: str | None = Header(default=None),
):
    user_lang = lang or detect_from_browser(accept_language or "")
    thread = {"id": thread_id, "content": "Post di test", "comments": []}
    result = translate_thread(thread, user_lang)
    return result


@router.patch("/user/language")
def update_user_language(payload: LanguagePayload):
    lang = payload.lang
    if lang not in config.SUPPORTED_LANGUAGES:
        raise HTTPException(status_code=400, detail="Lingua non supportata")
    return {"status": "ok", "language": lang}

