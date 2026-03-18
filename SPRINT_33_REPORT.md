# Sprint 33 — Legacy Removal + Cookie Unification
**Data:** 2026-03-18  
**Status:** COMPLETATO ✅

## Cookie Naming Unification
- Standard adottato: dash (access-token, refresh-token)
- File aggiornati:
  - backend/middlewares/isAuth.js
  - backend/utils/cookie.helper.js
  - backend/controllers/auth.controllers.js
  - backend/socketServer.js
  - frontend/src/serviceWorker.js
  - Test correlati in backend/tests: helpers.js, auth.test.js, auth.integration.test.js, auth.http.integration.test.js, isAuth.test.js, middlewares/isAuth.unit.test.js, mobile.api.test.js, sprintHelpers.js, auth/twoFactor.test.js
- Fallback underscore: RIMOSSO

## Legacy Removal
- frontend/public/offline.html: RIMOSSO ✅
- frontend/public/design-preview.html: RIMOSSO ✅
- Route React corrispondenti: operative ✅
- Vite build: OK ✅

## Root Cleanup
- Nessun file HTML/CSS/JS legacy in root o cartelle non standard

## Test Results
### Backend
- Suite: 74/74 passed
- Tests: 362/363 passed (1 skipped)

### Frontend
- Vitest: 115/115 passed
- Playwright: 4/4 passed

## Maturity
9.3 → 9.4/10

## Prossimo Sprint
Sprint 34 — Python Sidecar Decoupling
