import json
import logging
import os
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Sequence, Tuple

logger = logging.getLogger("vybe.python.recommendation")


@dataclass(frozen=True)
class PostInput:
    id: str
    title: str = ""
    body: str = ""
    tags: Tuple[str, ...] = ()


def _safe_json_log(event: str, **fields: Any) -> None:
    payload = {"event": event, **fields}
    try:
        logger.info(json.dumps(payload, ensure_ascii=False))
    except Exception:
        logger.info("%s %s", event, fields)


def _join_post_text(p: PostInput) -> str:
    tags = " ".join([t for t in p.tags if t])
    return " ".join([p.title or "", p.body or "", tags]).strip()


def _build_profile_text(user_id: str, posts: Sequence[PostInput], explicit_profile: Optional[str]) -> str:
    if explicit_profile:
        return explicit_profile
    tag_counts: Dict[str, int] = {}
    for p in posts:
        for t in p.tags:
            if not t:
                continue
            tag_counts[t] = tag_counts.get(t, 0) + 1
    if tag_counts:
        top_tags = [k for k, _v in sorted(tag_counts.items(), key=lambda kv: (-kv[1], kv[0]))[:25]]
        return " ".join(top_tags)
    return user_id


class RecommendationService:
    """
    Recommendation engine based on embeddings.

    - Primary: sentence-transformers all-MiniLM-L6-v2
    - Fallback: TF-IDF cosine similarity (scikit-learn) if the model can't load
    """

    def __init__(self) -> None:
        self._model = None
        self._model_error: Optional[str] = None

    def _load_model(self) -> None:
        if self._model is not None or self._model_error is not None:
            return
        if os.getenv("VYBE_DISABLE_SENTENCE_TRANSFORMERS") == "1":
            self._model_error = "disabled"
            return
        try:
            from sentence_transformers import SentenceTransformer  # type: ignore

            self._model = SentenceTransformer("all-MiniLM-L6-v2")
            _safe_json_log("model_loaded", model="all-MiniLM-L6-v2")
        except Exception as exc:
            self._model_error = str(exc)
            _safe_json_log("model_load_failed", error=str(exc))

    def rank_posts(
        self,
        user_id: str,
        posts: Sequence[PostInput],
        user_profile: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        self._load_model()
        profile_text = _build_profile_text(user_id, posts, user_profile)
        post_texts = [_join_post_text(p) for p in posts]

        if self._model is not None:
            try:
                profile_vec = self._model.encode([profile_text], normalize_embeddings=True)[0]
                post_vecs = self._model.encode(post_texts, normalize_embeddings=True)
                scores = [float(self._dot(v, profile_vec)) for v in post_vecs]
                return self._format_output(posts, scores)
            except Exception as exc:
                _safe_json_log("embed_failed", error=str(exc))

        scores = self._tfidf_scores(profile_text, post_texts)
        return self._format_output(posts, scores)

    def _dot(self, a: Sequence[float], b: Sequence[float]) -> float:
        return sum(float(x) * float(y) for x, y in zip(a, b))

    def _tfidf_scores(self, profile_text: str, post_texts: Sequence[str]) -> List[float]:
        try:
            from sklearn.feature_extraction.text import TfidfVectorizer  # type: ignore
            from sklearn.metrics.pairwise import cosine_similarity  # type: ignore

            vectorizer = TfidfVectorizer(max_features=4096, ngram_range=(1, 2))
            mat = vectorizer.fit_transform([profile_text, *post_texts])
            sims = cosine_similarity(mat[0:1], mat[1:]).flatten()
            return [float(x) for x in sims.tolist()]
        except Exception as exc:
            _safe_json_log("tfidf_failed", error=str(exc))
            return self._jaccard_scores(profile_text, post_texts)

    def _jaccard_scores(self, profile_text: str, post_texts: Sequence[str]) -> List[float]:
        profile_tokens = set(_tokenize_simple(profile_text))
        out: List[float] = []
        for t in post_texts:
            tokens = set(_tokenize_simple(t))
            if not profile_tokens or not tokens:
                out.append(0.0)
                continue
            inter = len(profile_tokens.intersection(tokens))
            union = len(profile_tokens.union(tokens))
            out.append(float(inter / union) if union else 0.0)
        return out

    def _format_output(self, posts: Sequence[PostInput], scores: Sequence[float]) -> List[Dict[str, Any]]:
        enriched = []
        for p, s in zip(posts, scores):
            enriched.append(
                {
                    "id": p.id,
                    "title": p.title,
                    "body": p.body,
                    "tags": list(p.tags),
                    "score": float(s),
                }
            )
        enriched.sort(key=lambda x: x["score"], reverse=True)
        return enriched


recommendation_service = RecommendationService()


def _tokenize_simple(text: str) -> List[str]:
    return [w.lower() for w in (text or "").replace("#", " ").replace(",", " ").split() if w]
