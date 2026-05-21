# Sprint 44 — PWA, Push Notifications, OAuth Social Login, i18n tooling

## Obiettivi completati

### 1) PWA Completion
- Manifest aggiornato (name/short_name VYBE, display standalone, start_url `/feed`, theme color `#6366f1`, icone 192/512 + maskable).
- Service Worker (injectManifest) con:
  - Cache-first per asset statici (script/style/image/font).
  - Network-first per chiamate API (`/api/*`) con fallback cache.
  - Offline fallback su `/offline.html`.
  - Cache dedicata per feed offline: salva una snapshot di 20 post per pagina offline.
- Aggiunta pagina `frontend/public/offline.html` che mostra i post salvati.
- Aggiunta route frontend `/feed` (alias della home feed) per coerenza con `start_url`.

### 2) Web Push Notifications
- Backend:
  - `web-push` integrato.
  - Endpoints:
    - `GET /api/v1/push/vapid-public-key`
    - `POST /api/v1/push/subscribe` (auth + CSRF)
    - `DELETE /api/v1/push/unsubscribe` (auth + CSRF)
  - Subscription salvata su `User.pushSubscriptions`.
  - Trigger “best-effort” da notification pipeline: se l’utente non ha socket attivi, invia push per `follow`, `like`, `message`.
- Frontend:
  - Hook `usePushNotifications` per permission, subscribe/unsubscribe, e “notify if background”.
  - In SocketProvider: quando arriva `newNotification` o `sendMessage`, se l’app è in background e permission è `granted`, mostra una notification via Service Worker.

### 3) OAuth Social Login
- Backend:
  - `passport`, `passport-google-oauth20`, `passport-github2`.
  - Endpoints:
    - `GET /api/v1/auth/google`
    - `GET /api/v1/auth/google/callback`
    - `GET /api/v1/auth/github`
    - `GET /api/v1/auth/github/callback`
  - Flow:
    - Se providerId già collegato → login.
    - Altrimenti se email già registrata → collega providerId e login.
    - Altrimenti crea utente (password random hashata, `isVerified=true`) e login.
  - Cookie JWT httpOnly settati come login tradizionale.
- Frontend:
  - Bottoni “Continua con Google/GitHub” in Login e Signup.
  - Gestione errore via querystring `oauthError=...` sulla pagina login.

### 4) i18n
- Script aggiunto: `npm run i18n:check` (valida EN/IT/ES/FR vs schema e lista chiavi mancanti/extra).

## Variabili d’ambiente (NON committare secret/keys)

Backend `.env`:
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`
- `FRONTEND_URL`, `BACKEND_URL` (consigliato per callback OAuth stabili)

## QA Checklist (manuale)
- PWA:
  - build prod e controllo installabilità + Lighthouse PWA (target ≥ 90).
  - offline: spegnere rete → navigazione deve mostrare `/offline.html` e lista post in cache.
- Push:
  - in prod HTTPS: consentire notifiche → subscribe → inviare un evento (like/follow/message) con app chiusa/background.
- OAuth:
  - verificare callback URL configurati su Google/GitHub e redirect finale su `/feed`.

