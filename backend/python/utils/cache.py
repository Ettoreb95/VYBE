import hashlib
import redis
import config


redis_client = redis.Redis(
    host=config.REDIS_HOST,
    port=config.REDIS_PORT,
    db=config.REDIS_DB,
    password=config.REDIS_PASSWORD,
    decode_responses=True,
)


def get_cache_key(text: str, target_lang: str) -> str:
    base = f"{text}:{target_lang}".encode("utf-8")
    digest = hashlib.md5(base).hexdigest()
    return f"trans:{digest}"


def get_cached(text: str, target_lang: str) -> str | None:
    key = get_cache_key(text, target_lang)
    return redis_client.get(key)


def set_cached(text: str, target_lang: str, translation: str) -> None:
    key = get_cache_key(text, target_lang)
    redis_client.setex(key, config.CACHE_TTL, translation)
