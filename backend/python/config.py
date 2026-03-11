import os

LIBRE_TRANSLATE_URL = os.getenv("LIBRE_TRANSLATE_URL", "http://localhost:5000/translate")
REDIS_HOST = os.getenv("REDIS_HOST", "localhost")
REDIS_PORT = int(os.getenv("REDIS_PORT", "6379"))
REDIS_DB = int(os.getenv("REDIS_DB", "1"))
REDIS_PASSWORD = os.getenv("REDIS_PASSWORD") or None
CACHE_TTL = int(os.getenv("CACHE_TTL", "86400"))
SUPPORTED_LANGUAGES = os.getenv("SUPPORTED_LANGUAGES", "it,en,fr,de,es,pt,ar,zh").split(",")
DEFAULT_LANGUAGE = os.getenv("DEFAULT_LANGUAGE", "en")
