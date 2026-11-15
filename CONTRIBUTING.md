# CONTRIBUTING

Grazie per voler contribuire a VYBE! Segui queste linee guida per mantenere il flusso di lavoro ordinato e coerente.

## Git Flow
- Branch naming: `feature/xxx`, `fix/xxx`, `chore/xxx`, `docs/xxx`
- Commit convention (Conventional Commits):
  - `feat:` nuova funzionalità
  - `fix:` correzione bug
  - `chore:` manutenzione (deps, config)
  - `docs:` documentazione
  - `test:` aggiunta/modifica test
  - `refactor:` refactoring senza cambio funzionalità
- Workflow: crea branch da `main` → PR → CI deve passare → merge

## Setup Locale
```bash
cd backend && npm install && npm run dev
cd frontend && npm install && npm run dev
```

## Eseguire i Test
```bash
cd backend && npm test
cd frontend && npm test
```

## PR Checks
Su ogni Pull Request vengono eseguiti i seguenti check:
- Lint backend e frontend
- Test unit/integration con coverage ≥85%
- E2E (Playwright) sui branch protetti o PR “ready”
- Security/CodeQL

Riproduzione locale:
```bash
# Backend
cd backend
npm ci
npm run lint
npm run test:coverage

# Frontend
cd ../frontend
npm ci
npm run lint
npm run test:coverage

# E2E (richiede browser Playwright)
cd ..
npx playwright install --with-deps
npx playwright test
```

## E2E: due profili (`core` e `security`)

La suite Playwright è divisa in due profili perché gli spec hanno bisogno di
ambienti backend incompatibili tra loro:

| Profilo | Backend | Env | Spec |
| --- | --- | --- | --- |
| `core` | `:5001` | `NODE_ENV=test`, `TOPIC_ACCESS_TEST_BYPASS=true` | post, commenti, auth, profilo, messaggi, notifiche, visibility, logout |
| `security` | `:5002` | `NODE_ENV=development`, guardie anti-bot **attive** | `signup-antibot.spec.js` |

Le guardie di registrazione si disattivano solo con `NODE_ENV=test`
(`backend/middlewares/signupGuard.js`) e il bypass dei topic richiede a sua
volta `NODE_ENV=test` (`backend/middlewares/topicAccess.middleware.js`): i due
profili non possono quindi condividere lo stesso processo backend. Poiché il
proxy del dev server Vite è per-processo, ogni profilo ha anche il proprio
frontend (`:5173` e `:5174`, vedi `VITE_API_PROXY_TARGET` in
`frontend/vite.config.js`). Mongo, i due backend e i due frontend vengono
avviati automaticamente da `playwright.config.js`.

```bash
# Entrambi i profili (default)
npx playwright test

# Solo un profilo
npx playwright test --project=core
npx playwright test --project=security
```

⚠️ Ferma i server di sviluppo locali prima di lanciare la suite, oppure usa
`CI=1`, altrimenti `reuseExistingServer` può riusare un backend avviato senza
le env di test e i test falliscono con `403`/`429`.

## Pull Request
- Compila il template PR e spunta la checklist
- Mantieni PR piccole e focalizzate
- Collega issue con `Closes #<id>` quando applicabile
