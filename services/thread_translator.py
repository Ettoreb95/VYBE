from services.translator import translate_batch


def translate_thread(thread: dict, user_lang: str) -> dict:
    comments = thread.get("comments") or []
    batch = [thread.get("content", "")] + [c.get("content", "") for c in comments]
    translations = translate_batch(batch, target=user_lang)

    main_translated = translations[0] if translations else ""
    new_comments = []
    for i, c in enumerate(comments):
        translated = translations[i + 1] if i + 1 < len(translations) else ""
        new_comments.append({**c, "translated_content": translated})

    return {**thread, "translated_content": main_translated, "comments": new_comments}


def translate_feed(posts: list[dict], user_lang: str) -> list[dict]:
    if not posts:
        return []
    batch = [p.get("content", "") for p in posts]
    translations = translate_batch(batch, target=user_lang)

    result = []
    for i, p in enumerate(posts):
        translated = translations[i] if i < len(translations) else ""
        result.append({**p, "translated_content": translated})
    return result

