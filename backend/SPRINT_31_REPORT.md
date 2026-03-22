# Sprint 31 — Refresh Token Rotation

**Data:** 2026-03-18
**Status:** COMPLETATO

## Implementazione

- Access token: 15 minuti (ridotto da 7gg)
- Refresh token: 7 giorni con rotation automatica
- Storage: RefreshToken collection (hash SHA256)
- Theft detection: family invalidation su token reuse
- Logout-all-devices: revoca tutti i RefreshToken attivi

## Endpoint aggiunti

- POST /api/v1/auth/refresh-token
- POST /api/v1/auth/logout-all-devices

## File modificati

- backend/services/auth/session.service.js
- backend/controllers/auth.controllers.js
- backend/routes/auth.routes.js
- backend/models/RefreshToken.js
- backend/tests/helpers.js (cookies esposti)
- backend/tests/auth/refreshToken.service.unit.test.js
- backend/tests/auth/refreshToken.integration.test.js

## Debito tecnico noto

- Unificare naming cookie access_token/access-token in Sprint 32
- Frontend interceptor Axios per auto-refresh su 401

## Test Results

- Prima Sprint 31: 352/353
- Dopo Sprint 31: 362/363+

## Prossimo Sprint

Sprint 32 — Frontend Feature Parity (Parte 1)
