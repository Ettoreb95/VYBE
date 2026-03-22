# Python Sidecar Audit — Sprint 34

## URL Sidecar

- Configurazione: `process.env.PYTHON_SERVICE_URL` (fallback: `http://localhost:8000`)
- Mount interno backend: [`app.js` → `/internal/python`](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/app.js#L195-L197)

## Endpoint esposti dal sidecar

| Endpoint                                   | Metodo | Payload                                                                 | Risposta                                                                  | Chiamato da                                                                                                                                                                  |
| ------------------------------------------ | ------ | ----------------------------------------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/api/translate/thread/{threadId}?lang=xx` | GET    | Nessun body. Headers: `Accept`, `Accept-Language` (forward da request). | JSON con thread e commenti con `translated_content`. Errori con `detail`. | [`internalPython.routes.js` → GET `/internal/python/translate/thread/:threadId`](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/routes/internalPython.routes.js#L30-L52) |
| `/api/translate/user/language`             | PATCH  | Body JSON: `{ "lang": "xx" }`                                           | JSON con esito e lingua impostata (validata). Errori con `detail`.        | [`internalPython.routes.js` → PATCH `/internal/python/user/language`](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/routes/internalPython.routes.js#L54-L74)            |

## Tipo chiamate

- Sincrone (bloccanti): 2
- Asincrone: 0

## Rischio SSRF

- Route protetta da: header segreto `x-internal-secret` confrontato con `process.env.INTERNAL_PYTHON_SECRET` tramite `crypto.timingSafeEqual` ([`internalPython.routes.js`](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/routes/internalPython.routes.js#L10-L28))
- IP whitelist: non presente
- Token aggiuntivi: non presenti

## Mappatura chiamate HTTP (dettaglio)

- GET `/internal/python/translate/thread/:threadId`
  - Endpoint chiamato: `GET ${PYTHON_SERVICE_URL}/api/translate/thread/{threadId}?lang=xx`
  - Payload inviato: nessun body; headers `Accept`, `Accept-Language` (dal client)
  - Risposta attesa: JSON; in caso di errore usa `data.detail` come messaggio; altrimenti `200 { success: true, message: "OK", data }`
  - Controller/service che la chiama: handler in `routes/internalPython.routes.js`
  - Tipo: sincrona (`await fetch(...)`)

- PATCH `/internal/python/user/language`
  - Endpoint chiamato: `PATCH ${PYTHON_SERVICE_URL}/api/translate/user/language`
  - Payload inviato: body `{ "lang": "xx" }` (forward di `req.body`)
  - Risposta attesa: JSON; in caso di errore usa `data.detail` come messaggio; altrimenti `200 { success: true, message: "OK", data }`
  - Controller/service che la chiama: handler in `routes/internalPython.routes.js`
  - Tipo: sincrona (`await fetch(...)`)

## Piano disaccoppiamento

- Queue BullMQ proposta: `python-tasks`
- Job types proposti:
  - `translate_thread` — input: `{ threadId, lang? }`, output: thread tradotto
  - `update_user_language` — input: `{ userId, lang }`, output: esito impostazione lingua

## Evidenze di configurazione

- Variabile d’ambiente: `PYTHON_SERVICE_URL` (vedi [`internalPython.routes.js`](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/routes/internalPython.routes.js#L8))
- Documentazione servizio Python: [`backend/python/README.md`](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/python/README.md#L21-L45)

## File che matchano i pattern di ricerca

- Effettive chiamate HTTP al sidecar:
  - [`backend/routes/internalPython.routes.js`](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/routes/internalPython.routes.js)
- Match testuali (non chiamano il sidecar):
  - [`backend/app.js`](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/app.js) — mount `/internal/python`
  - [`backend/config/featureFlags.js`](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/config/featureFlags.js) — flag `python-recommendations-enabled`
  - [`backend/middlewares/botProtection.js`](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/middlewares/botProtection.js) — UA regex `python-requests`
  - [`backend/scripts/load-test.js`](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/scripts/load-test.js) — usa `localhost:5001` (backend), non sidecar
  - [`backend/scripts/create-user.js`](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/scripts/create-user.js) — usa `localhost:5001` (backend), non sidecar
