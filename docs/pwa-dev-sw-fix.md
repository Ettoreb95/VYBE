# Fix Service Worker (dev)

## Sintomo

In sviluppo su Vite, il browser mostra:

- Failed to register a ServiceWorker ... dev-sw.js?dev-sw: ServiceWorker script evaluation failed

## Causa principale

La PWA veniva abilitata in modalità dev (`devOptions.enabled: true`). In questo progetto il Service Worker sorgente usa moduli (Workbox via `import ... from 'workbox-precaching'`), e la registrazione/compilazione del dev service worker può fallire causando l’errore in console.

## Soluzione

- Disabilitata la PWA in dev di default.
- Aggiunto un flag esplicito per abilitarla quando serve (`PWA_DEV=true`) e, in quel caso, registrazione come `type: 'module'`.

## Test

### Dev (default)

1. Avvia:
   - `cd frontend && npm run dev -- --port 5173`
2. Apri:
   - `http://localhost:5173/`
3. Atteso:
   - nessun errore di registrazione service worker in console

### Dev (PWA abilitata esplicitamente)

1. Avvia:
   - `cd frontend && PWA_DEV=true npm run dev -- --port 5173`
2. Apri:
   - `http://localhost:5173/`
3. Atteso:
   - service worker registrato senza errori su Chromium-based browser

### Unit test (config)

- `cd frontend && npm run test -- -t pwa.config`
  - Verifica che `PWA_DEV` disabiliti/abiliti coerentemente `devOptions.enabled`.

### Build (prod)

1. Esegui:
   - `cd frontend && npm run build`
2. Atteso:
   - build OK
   - `dist/serviceWorker.js` generato senza `import`/`export` (bundle compatibile classic).

