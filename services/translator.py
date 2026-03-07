import requests
import config
from utils.cache import get_cached, set_cached


def translate_batch(texts: list[str], target: str, source: str = "auto") -> list[str]:
    total = len(texts)
    results: list[str | None] = [None] * total

    to_translate_indices: list[int] = []
    to_translate_texts: list[str] = []

    for idx, text in enumerate(texts):
        cached = get_cached(text, target)
        if cached is not None:
            results[idx] = cached
        else:
            to_translate_indices.append(idx)
            to_translate_texts.append(text)

    if to_translate_texts:
        payload = {
            "q": to_translate_texts,
            "source": source,
            "target": target,
            "format": "text",
        }
        try:
            resp = requests.post(
                config.LIBRE_TRANSLATE_URL, json=payload, timeout=10
            )
            resp.raise_for_status()
            data = resp.json()

            # LibreTranslate may return a list of strings or a list of objects with 'translatedText'
            translations: list[str] = []
            if isinstance(data, list):
                for item in data:
                    if isinstance(item, str):
                        translations.append(item)
                    elif isinstance(item, dict) and "translatedText" in item:
                        translations.append(str(item["translatedText"]))
                    else:
                        translations.append(str(item))
            elif isinstance(data, dict) and "translatedText" in data:
                translations = [str(data["translatedText"])]
            else:
                translations = [str(data)]

            if len(translations) != len(to_translate_texts):
                # Fallback if the response size is unexpected
                for i, idx in enumerate(to_translate_indices):
                    results[idx] = to_translate_texts[i]
                return [r if r is not None else "" for r in results]

            for i, trans in enumerate(translations):
                orig_idx = to_translate_indices[i]
                original_text = to_translate_texts[i]
                set_cached(original_text, target, trans)
                results[orig_idx] = trans
        except requests.RequestException:
            # On network/API errors, fall back to original texts for missing entries
            for i, idx in enumerate(to_translate_indices):
                results[idx] = to_translate_texts[i]

    # Fill any remaining None (shouldn't happen) with original input
    for i, r in enumerate(results):
        if r is None:
            results[i] = texts[i]

    return results

