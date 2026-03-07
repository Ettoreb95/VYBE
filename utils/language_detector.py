from typing import Optional
from langdetect import detect as _detect
from config import SUPPORTED_LANGUAGES, DEFAULT_LANGUAGE


def _normalize_lang(lang: Optional[str]) -> Optional[str]:
    if not lang:
        return None
    lang = lang.strip().lower()
    if ";" in lang:
        lang = lang.split(";", 1)[0]
    if "," in lang:
        lang = lang.split(",", 1)[0]
    if "-" in lang:
        lang = lang.split("-", 1)[0]
    return lang or None


def detect_from_browser(header: str) -> str:
    code = _normalize_lang(header)
    if code and code in SUPPORTED_LANGUAGES:
        return code
    return DEFAULT_LANGUAGE


def detect_from_text(text: str) -> str:
    try:
        detected = _normalize_lang(_detect(text))
        if detected and detected in SUPPORTED_LANGUAGES:
            return detected
        return DEFAULT_LANGUAGE
    except Exception:
        return DEFAULT_LANGUAGE

