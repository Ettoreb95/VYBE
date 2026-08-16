import json
import logging
from dataclasses import dataclass
from typing import Any, Dict, Optional

logger = logging.getLogger("vybe.python.shadow_ml")


def _safe_json_log(event: str, **fields: Any) -> None:
    payload = {"event": event, **fields}
    try:
        logger.info(json.dumps(payload, ensure_ascii=False))
    except Exception:
        logger.info("%s %s", event, fields)


@dataclass(frozen=True)
class ShadowScoreInput:
    post_length: int
    link_count: int
    caps_ratio: float
    new_account: bool
    report_count: int


class ShadowMLService:
    """
    Lightweight LogisticRegression model for shadow-risk scoring.

    The model is trained on a small synthetic dataset to keep the worker self-contained.
    If sklearn is unavailable or training fails, a deterministic heuristic fallback is used.
    """

    def __init__(self) -> None:
        self._model = None
        self._model_error: Optional[str] = None

    def _ensure_model(self) -> None:
        if self._model is not None or self._model_error is not None:
            return
        try:
            from sklearn.linear_model import LogisticRegression  # type: ignore
            import numpy as np  # type: ignore

            X = np.array(
                [
                    [50, 0, 0.05, 0, 0],
                    [120, 0, 0.08, 0, 0],
                    [250, 1, 0.10, 0, 1],
                    [600, 2, 0.12, 0, 2],
                    [900, 3, 0.18, 1, 1],
                    [1200, 4, 0.22, 1, 3],
                    [2000, 6, 0.30, 1, 8],
                    [80, 0, 0.02, 1, 0],
                    [140, 0, 0.04, 1, 1],
                    [400, 1, 0.07, 0, 5],
                    [700, 2, 0.15, 1, 6],
                    [1500, 5, 0.35, 1, 10],
                ],
                dtype=float,
            )
            y = np.array([0, 0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1], dtype=int)

            model = LogisticRegression(max_iter=200, random_state=42)
            model.fit(X, y)
            self._model = model
            _safe_json_log("shadow_model_trained")
        except Exception as exc:
            self._model_error = str(exc)
            _safe_json_log("shadow_model_failed", error=str(exc))

    def score(self, features: ShadowScoreInput) -> Dict[str, Any]:
        self._ensure_model()

        if self._model is not None:
            try:
                import numpy as np  # type: ignore

                x = np.array(
                    [
                        [
                            float(max(0, features.post_length)),
                            float(max(0, features.link_count)),
                            float(max(0.0, min(1.0, features.caps_ratio))),
                            float(1.0 if features.new_account else 0.0),
                            float(max(0, features.report_count)),
                        ]
                    ],
                    dtype=float,
                )
                prob = float(self._model.predict_proba(x)[0, 1])
                return self._format(prob, model="logreg")
            except Exception as exc:
                _safe_json_log("shadow_predict_failed", error=str(exc))

        prob = self._heuristic_prob(features)
        return self._format(prob, model="heuristic")

    def _heuristic_prob(self, f: ShadowScoreInput) -> float:
        p = 0.05
        if f.new_account:
            p += 0.15
        p += min(0.25, (f.link_count / 6.0) * 0.25)
        p += min(0.25, (f.report_count / 10.0) * 0.25)
        p += min(0.2, max(0.0, (f.caps_ratio - 0.15)) * 0.6)
        p += min(0.2, (max(0, f.post_length - 800) / 2000.0) * 0.2)
        return max(0.0, min(1.0, p))

    def _format(self, prob: float, model: str) -> Dict[str, Any]:
        if prob >= 0.75:
            label = "high"
        elif prob >= 0.45:
            label = "medium"
        else:
            label = "low"
        _safe_json_log("shadow_scored", probability=prob, label=label, model=model)
        return {"shadowRisk": float(prob), "label": label, "model": model}


shadow_ml_service = ShadowMLService()
