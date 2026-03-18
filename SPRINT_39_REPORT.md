# Sprint 39 — Frontend Auto-Refresh Token
**Data:** 2026-03-19
**Status:** COMPLETATO ✅

## Implementazione
- axiosInstance centralizzata con interceptor 401
- Auto-refresh silenzioso: 401 → POST /refresh-token → retry request
- Queue delle request in attesa durante refresh
- Logout automatico via CustomEvent se refresh fallisce
- withCredentials: true su tutte le chiamate

## Flusso
1. Request → 401
2. Interceptor blocca, chiama /refresh-token
3. Nuovo access token nel cookie
4. Request originale ripetuta
5. Se refresh fallisce → event 'auth:logout' → redirect /login

## File modificati
- frontend/src/api/axiosInstance.js (nuovo)
- frontend/src/App.jsx (listener auth:logout)
- frontend/src/api/client.js (aggiornato per esportare l’istanza centralizzata)
- [Nessuna altra importazione diretta di axios trovata: tutta la codebase usa client]

## Test Results
- Frontend: 117/117 passed
- Backend: 377/378 passed
- Playwright: 5/19 passed (1 skipped)

## Prossimo Sprint
Sprint 40 — Worker Python Reale
