# VYBE Python Service (Traduzione)

Microservizio Python che fornisce traduzione di thread e feed con caching su Redis. Espone API HTTP tramite FastAPI ed utilizza un'istanza esterna di LibreTranslate per eseguire la traduzione.

## Cosa fa

- NLP: traduzione testi (thread, commenti, feed) verso una lingua target.
- Caching: redis TTL per evitare richieste duplicate alla stessa combinazione testo→lingua.
- Rilevamento lingua: utility per normalizzare/ricavare la lingua da header browser o testo.

Componenti principali:

- `services/translator.py` — batch translation verso LibreTranslate + cache.
- `services/thread_translator.py` — orchestration per thread/feed.
- `utils/cache.py` — client Redis e chiavi cache.
- `utils/language_detector.py` — rilevamento/normalizzazione lingua.
- `routes/translation_routes.py` — APIRouter FastAPI con endpoint di traduzione.
- `main.py` — FastAPI app che monta le routes e un `/health`.
- `config.py` — configurazione tramite variabili d'ambiente con fallback sensati.

## API HTTP esposta (interna)

Base URL del servizio: `http://python-service:8000`

- `GET /health`
  - Ritorna `{ "status": "ok" }`

- `GET /api/translate/thread/{thread_id}?lang=xx`
  - Headers: `Accept-Language` opzionale (usata se `lang` non presente)
  - Ritorna il thread con campo `translated_content` e commenti arricchiti di `translated_content`

- `PATCH /api/translate/user/language`
  - Body: `{ "lang": "xx" }`
  - Valida la lingua rispetto a `SUPPORTED_LANGUAGES`

## Invocazione dal backend Node.js

Il backend Express espone una rotta interna che fa da proxy al microservizio:

- `GET /internal/python/translate/thread/:threadId?lang=xx`
- `PATCH /internal/python/user/language`

Il backend usa la variabile d'ambiente `PYTHON_SERVICE_URL` (impostata in docker-compose) per raggiungere il servizio.

## Configurazione

Variabili supportate in `backend/python/config.py`:

- `LIBRE_TRANSLATE_URL` (default `http://localhost:5000/translate`)
- `REDIS_HOST` (default `localhost`)
- `REDIS_PORT` (default `6379`)
- `REDIS_DB` (default `1`)
- `REDIS_PASSWORD` (opzionale; richiesto se Redis è protetto)
- `CACHE_TTL` (default `86400` secondi)
- `SUPPORTED_LANGUAGES` (lista separata da virgole, default `it,en,fr,de,es,pt,ar,zh`)
- `DEFAULT_LANGUAGE` (default `en`)

In ambiente docker, `REDIS_HOST` viene impostato a `redis` e la password è propagata da `${REDIS_PASSWORD}`.

## Esecuzione

### Con Docker (consigliato)

1. Assicurarsi di avere un `.env` con `REDIS_PASSWORD`, `MONGO_ROOT_PASSWORD`, `JWT_SECRET`, ecc.
2. Avviare:
   - `docker compose up --build`
3. Il servizio python sarà disponibile internamente su `http://python-service:8000`.

### Locale (sviluppo)

```
cd backend/python
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

## Test

```
cd backend/python
python -m unittest
```

## Note

- Il servizio si affida ad un'istanza esterna di LibreTranslate. Impostare `LIBRE_TRANSLATE_URL` di conseguenza.
- Il caching Redis si basa su password se abilitata in compose. Assicurarsi che `REDIS_PASSWORD` sia presente nelle variabili d'ambiente.
