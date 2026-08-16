import json
import logging
import math
import re
from dataclasses import dataclass
from typing import Any, Dict, List, Tuple

logger = logging.getLogger("vybe.python.ai_scoring")


def _safe_json_log(event: str, **fields: Any) -> None:
    payload = {"event": event, **fields}
    try:
        logger.info(json.dumps(payload, ensure_ascii=False))
    except Exception:
        logger.info("%s %s", event, fields)


_WORD_RE = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿ0-9']+")
_SENTENCE_RE = re.compile(r"[.!?]+")

_STOPWORDS = {
    "it": {
        "e",
        "il",
        "lo",
        "la",
        "i",
        "gli",
        "le",
        "un",
        "uno",
        "una",
        "di",
        "a",
        "da",
        "in",
        "con",
        "su",
        "per",
        "tra",
        "fra",
        "che",
        "non",
        "si",
        "è",
        "sono",
        "era",
        "come",
        "più",
        "meno",
        "ma",
        "o",
        "anche",
        "solo",
        "se",
        "poi",
        "quindi",
    },
    "en": {
        "the",
        "a",
        "an",
        "and",
        "or",
        "to",
        "of",
        "in",
        "for",
        "on",
        "with",
        "that",
        "this",
        "is",
        "are",
        "was",
        "were",
        "be",
        "as",
        "by",
        "it",
        "not",
        "but",
        "from",
    },
}


def _tokenize(text: str) -> List[str]:
    return [m.group(0).lower() for m in _WORD_RE.finditer(text or "")]


def _sentence_lengths(text: str) -> List[int]:
    parts = [p.strip() for p in _SENTENCE_RE.split(text or "") if p.strip()]
    out = []
    for p in parts:
        out.append(len(_tokenize(p)))
    return out


def _sigmoid(x: float) -> float:
    if x >= 0:
        z = math.exp(-x)
        return 1.0 / (1.0 + z)
    z = math.exp(x)
    return z / (1.0 + z)


def _clamp01(x: float) -> float:
    return max(0.0, min(1.0, x))


@dataclass(frozen=True)
class AIScore:
    isAI: bool
    confidence: float
    signals: List[Dict[str, Any]]


def score_ai_content(text: str, lang: str = "auto") -> AIScore:
    """
    Lightweight AI-content scoring (heuristic).

    Output:
      - isAI: bool
      - confidence: float (0..1)
      - signals: list of structured signal objects
    """
    try:
        raw = text or ""
        tokens = _tokenize(raw)
        n = len(tokens)
        length = len(raw)

        if length < 20 or n < 5:
            return AIScore(isAI=False, confidence=0.0, signals=[{"name": "too_short", "value": length}])

        unique_ratio = len(set(tokens)) / max(1, n)
        caps_ratio = sum(1 for c in raw if c.isupper()) / max(1, sum(1 for c in raw if c.isalpha()))
        link_count = len(re.findall(r"https?://", raw))
        punct_ratio = sum(1 for c in raw if c in ".,;:!?") / max(1, length)

        sent_lens = _sentence_lengths(raw)
        if sent_lens:
            avg_sent = sum(sent_lens) / len(sent_lens)
            variance = sum((x - avg_sent) ** 2 for x in sent_lens) / max(1, len(sent_lens))
            sent_var = math.sqrt(variance)
        else:
            avg_sent = 0.0
            sent_var = 0.0

        stopwords = _STOPWORDS.get(lang, None)
        if stopwords is None and lang == "auto":
            stopwords = _STOPWORDS["it"]
        stop_ratio = sum(1 for t in tokens if t in (stopwords or set())) / max(1, n)

        repeated_bigrams = 0
        seen = {}
        for i in range(len(tokens) - 1):
            bg = f"{tokens[i]} {tokens[i+1]}"
            seen[bg] = seen.get(bg, 0) + 1
        for v in seen.values():
            if v > 1:
                repeated_bigrams += v - 1
        rep_bigram_ratio = repeated_bigrams / max(1, len(tokens) - 1)

        signals: List[Tuple[str, float, float]] = [
            ("unique_ratio_low", _clamp01(1.0 - unique_ratio), 1.2),
            ("repetition", _clamp01(rep_bigram_ratio * 2.0), 1.4),
            ("sentence_uniformity", _clamp01(1.0 - min(1.0, sent_var / 8.0)), 0.9),
            ("punctuation_low", _clamp01(0.08 - punct_ratio) / 0.08, 0.6),
            ("caps_ratio_high", _clamp01((caps_ratio - 0.25) / 0.5), 0.5),
            ("link_count", _clamp01(link_count / 3.0), 0.3),
            ("stopword_ratio_high", _clamp01((stop_ratio - 0.55) / 0.35), 0.4),
        ]

        score = 0.0
        structured: List[Dict[str, Any]] = []
        for name, value, weight in signals:
            score += value * weight
            structured.append({"name": name, "value": float(value), "weight": float(weight)})

        confidence = _sigmoid(score - 1.6)
        is_ai = confidence >= 0.65

        _safe_json_log("ai_scored", length=length, confidence=confidence, isAI=is_ai)
        return AIScore(isAI=is_ai, confidence=float(confidence), signals=structured)
    except Exception as exc:
        _safe_json_log("ai_scoring_failed", error=str(exc))
        return AIScore(isAI=False, confidence=0.0, signals=[{"name": "scoring_failed"}])


def score_ai_content_dict(text: str, lang: str = "auto") -> Dict[str, Any]:
    result = score_ai_content(text, lang)
    return {"isAI": result.isAI, "confidence": result.confidence, "signals": result.signals}

