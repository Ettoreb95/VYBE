# Tracing & Logs (OpenTelemetry)

Questa guida sintetica descrive come usare il tracing di business e la correlazione log ↔ trace in VYBE backend.

## Avvio Collector locale
- Installa e avvia un Collector OTEL locale o usa `docker`:

```bash
docker run --rm -p 4317:4317 -p 4318:4318 \
  -v $PWD/otel-collector-config.yaml:/etc/otelcol/config.yaml \
  otel/opentelemetry-collector:latest
```

- Imposta le variabili nel tuo `.env`:
  - `OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4317`
  - `OTEL_SERVICE_NAME=vybe-backend` (opzionale, default: `vybe-backend`)
- L’app continua ad avviarsi anche senza Collector attivo; l’exporter OTLP è best-effort.

## Custom spans di business
- Helper disponibili in `backend/monitoring/tracing-config.js`:
  - `withSpan(name, fn, attributes?)`: crea uno span figlio, esegue `fn(span)` e chiude lo span catturando errori.
  - Convenzioni nomi: `Component.Method`, es. `RecommendationsService.discoverUsers`, `MediaQueue.processJob`.
- Esempio d’uso:

```js
import { withSpan } from '../monitoring/tracing-config.js';

await withSpan('FeedService.getUserFeed', async (span) => {
  span.setAttribute('user.id', userId);
  const feed = await loadFeed(userId);
  return feed;
});
```

## Filtrare traces per operationName
- In Jaeger/Tempo/Zipkin o UI equivalente, filtra per `Service: vybe-backend` e `Operation: <nome-span>`, ad es.:
  - `RecommendationsService.discoverUsers`
  - `MediaQueue.processJob`
- Aggiungi filtri per attributi utili: `user.id`, `job.id`, `http.route`, `http.status_code`.

## Correlazione Log ↔ Trace
- Il logger (`backend/utils/logger.js`) arricchisce automaticamente ogni log con:
  - `traceId` e `spanId` correnti (prefisso), derivati dal contesto OTEL attivo.
- Esempio di riga log:

```
[INFO] 2026-03-17T12:34:56.789Z [traceId=4f2c... spanId=9abc...] HTTP Request { method: 'GET', path: '/api/v1/...' }
```

- Per correlare:
  1. Copia `traceId` dal log.
  2. Incollalo nel campo di ricerca della UI del tracing.
  3. Apri la trace per analizzare gli span di business e gli errori registrati.

## Error tracing
- L’error handler globale registra l’eccezione sullo span attivo e imposta lo status `ERROR`.
- I job di coda e i servizi strumentati con `withSpan` registrano automaticamente `recordException` in caso di throw.
- Attributi aggiuntivi registrati sugli errori:
  - `http.route`, `http.method`, `http.status_code`, `user.id` (se presente)

## Livelli di log
- Produzione: usa `info`, `warn`, `error`. `debug` è silenziato.
- Sviluppo/test: `debug` è abilitato.

## Nomenclature e attributi consigliati
- `vybe.component`: `service` | `controller` | `queue.worker` | `repository`
- `user.id`, `job.id`, `job.type`, `db.collection`, `paging.limit/page/cursor.present`

