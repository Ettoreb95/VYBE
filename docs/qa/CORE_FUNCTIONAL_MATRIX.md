# VYBE — Matrice Funzionale Core (QA Baseline)

> **Scopo**: inventario riproducibile dei percorsi utente realmente supportati dal codice,
> come punto di partenza per il collaudo. Documento di ricognizione, **non** una dichiarazione
> di qualità o di prontezza al rilascio.
>
> **Nessuna dichiarazione "production-ready" è espressa o implicita in questo documento.**

- **Data ricognizione**: 2026-10-18
- **Branch**: `fix/qa-p0-p1`
- **HEAD**: `4cc9deac77a9126ec0c5f6404c8e7c3e46477c5e`
- **Working tree**: **sporco** (vedi §1). Vincolo operativo: nessun branch/commit finché non è
  concordato un consolidamento esplicito.
- **Metodo**: lettura diretta di route/controller/model frontend+backend e delle configurazioni
  di test. Nessuna funzionalità è stata inferita o aggiunta: ogni riga cita il file sorgente.

---

## Legenda di stato

| Stato | Significato |
|---|---|
| **IMPLEMENTED** | Percorso completo presente (UI + API/socket + persistenza) e raggiungibile. |
| **INCOMPLETE** | Esiste una parte (es. model o endpoint) ma manca il flusso utente end-to-end. |
| **NOT PRESENT** | Non esiste alcuna implementazione nel codice. |
| **DISABLED BY CONFIG** | Implementato ma inattivo con la configurazione corrente / per default. |

---

## 1. Stato Git (verificato)

| Voce | Valore |
|---|---|
| Branch corrente | `fix/qa-p0-p1` |
| HEAD | `4cc9deac77a9126ec0c5f6404c8e7c3e46477c5e` — *"chore: production deployment, health checks, backup and rollback readiness"* |
| Ahead / Behind vs `origin/HEAD` | `0` avanti / `17` indietro |
| Stash presenti | `16` |
| Working tree | **SPORCO** |

**File modificati (tracked, non committati):**

| File | Modifiche | Sprint |
|---|---|---|
| `.github/workflows/ci.yml` | gate CI hardening | hardening |
| `playwright.config.js` | config E2E / cleanup porte | hardening |
| `backend/tests/rateLimiter.isolated.test.js` | test rate limiter | hardening |
| `frontend/package-lock.json` | lockfile | dipendenze |
| `frontend/package.json` | versione react-dom | dipendenze |
| `backend/services/tokenBlacklist.js` | **fail-closed** su revoca | auth/sessione |
| `backend/middlewares/isAuth.js` | rimozione chiave legacy morta + 503 controllato | auth/sessione |
| `backend/middlewares/checkTokenRevocation.js` | 503 vs 500 | auth/sessione |
| `backend/socket/index.js` | handshake fail-closed | auth/sessione |
| `backend/tests/middlewares/isAuth.unit.test.js` | test revoca aggiornati + recupero Redis | auth/sessione |
| `backend/tests/middlewares/checkTokenRevocation.test.js` | test 503 | auth/sessione |
| `backend/utils/cookie.helper.js` | `SameSite` configurabile (§4) | auth/sessione |
| `frontend/src/redux/store.js` | reset slice account-scoped al cambio utente | auth/sessione |
| `backend/utils/sanitizeUser.js` | rimozione estesa dei campi sensibili dal payload utente (§12.2) | auth/sessione |
| `backend/tests/auth.controllers.test.js` | test di regressione "signup non espone campi interni" (§12.2) | auth/sessione |

**File untracked:**

| File | Natura | Contiene segreti? |
|---|---|---|
| `RAPPORTO_DUE_DILIGENCE_VYBE.pdf` | Report DD (sessione precedente) | No (scansione `strings` già eseguita) |
| `REPORT_FIX.md` | Report di fix QA | Da rivalidare prima del commit |
| `TEST_REPORT_BACKEND.md` | Report test backend | No (conteggi) |
| `TEST_REPORT_E2E.md` | Report test E2E | **Sì: credenziali di test in chiaro** (righe ~177/179) — non segreti di produzione, ma da dichiarare/redigere prima del versionamento |
| `scripts/frontend-runtime-smoke.mjs` | Smoke test runtime frontend | No |
| `docs/qa/` | questa matrice | No |
| `e2e/auth-signup-flow.spec.js` | E2E percorso registrazione (nuovo) | No (email sintetiche) |
| `frontend/src/redux/store.switch-user.test.js` | test reset slice al cambio utente | No |
| `frontend/src/redux/userSlice.bootstrap.test.js` | test bootstrap `/me` | No |

> **Azione imposta (task 4)**: Il working tree è sporco → **stop**. Non creare branch e non
> committare. Vedi §8 per la proposta di consolidamento.

---

## 2. Preparazione ambienti (isolamento QA)

### 2.1 Variabili e flag rilevanti (solo nomi, nessun valore)

| Variabile | Ruolo | Note di collaudo |
|---|---|---|
| `NODE_ENV` | Ambiente backend | `test` disattiva CAPTCHA e abilita mock Redis |
| `MONGO_URI` | Database | **Deve puntare a un DB dedicato per run** |
| `REDIS_DISABLED` | Spegne Redis/queue | `true` in unit test |
| `DISABLE_RATE_LIMIT` | Disattiva rate limit | **Ignorato in production** ([rateLimiter.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/middlewares/rateLimiter.js)) |
| `DISABLE_CAPTCHA` | Salta Turnstile | Solo dev/test |
| `DISABLE_SIGNUP_GUARD` | Salta guardie signup | Solo dev/test |
| `DISABLE_EMAIL_DELIVERABILITY` | Salta check email | Solo dev/test |
| `TURNSTILE_SECRET_KEY` | CAPTCHA Cloudflare | Attivo **solo se valorizzata** ([signupGuard.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/middlewares/signupGuard.js)) |
| `TOPIC_ACCESS_TEST_BYPASS` | Bypassa accesso topic | **Solo profilo `core`** di Playwright |
| `MASTER_ENCRYPTION_KEY` | Chiave crypto | Non toccare (crypto in standby) |
| `AI_MODERATION_MODE` | Moderazione AI | `strict` in prod, `disabled` in dev/test |
| `FEED_CACHE_ENABLED` | Cache feed | Default `true` |
| `FEATURE_FLAGS_DEFAULT_TRUE` | Flag locali | Fallback se `UNLEASH_URL` assente |

### 2.2 Profili di collaudo

| Profilo | NODE_ENV | Bypass attivi | Uso |
|---|---|---|---|
| **Unit/Integration** | `test` | mock Redis, CAPTCHA, guardie | Solo unit/integration (mock ammessi) |
| **E2E `core`** (Playwright :5173/:5001) | `test` | `TOPIC_ACCESS_TEST_BYPASS=true`, `DISABLE_RATE_LIMIT=true`, `REDIS_DISABLED=true` | Regressione funzionale |
| **E2E `security`** (Playwright :5174/:5002) | `development` | **anti-bot ATTIVI** | Anti-bot / guardie |
| **Collaudo production-like** (definizione, §9) | `production`-like | **nessun bypass** | Verifica finale |

---

## 3. Inventario funzionale core

### A. Registrazione, Login e Account

| # | Funzionalità | Percorso UI | Endpoint / Socket.IO | Prerequisiti | Test esistenti | Gap | Stato |
|---|---|---|---|---|---|---|---|
| A1 | Registrazione | `/signup` | `POST /api/v1/auth/signup` (`/register` alias) | Email valida, CAPTCHA (se configurato) | `signup-antibot.spec.js`, `signupGuard.test.js` | — | IMPLEMENTED |
| A2 | Verifica email | `/verify-email`, `/confirm-*` | `POST /api/v1/auth/verify-email`, `/resend-verification`, `/confirm` | Token email | `auth.spec.js` | — | IMPLEMENTED |
| A3 | Login | `/login` | `POST /api/v1/auth/signin` | Account attivo | `auth.spec.js`, `global-setup.js` | — | IMPLEMENTED |
| A4 | OTP login | `/login` | `POST /api/v1/auth/verify-otp`, `/resend-otp` | — | `auth.spec.js` | — | IMPLEMENTED |
| A5 | Logout | UI menù utente | `POST`/`DELETE /api/v1/auth/logout` | Sessione | `logout.spec.js` | — | IMPLEMENTED |
| A6 | Refresh sessione | trasparente (axios) | `POST /api/v1/auth/refresh-token` | Cookie refresh | — | — | IMPLEMENTED |
| A7 | Logout globale (tutti i device) | `/settings` | `POST /api/v1/auth/logout-all-devices` | Sessione | — | — | IMPLEMENTED |
| A8 | Recupero password | `/login` → reset | `POST /api/v1/auth/forgot-password`, `/resend-reset`, `/reset-password` | Email | — | — | IMPLEMENTED |
| A9 | Recupero via domande sicurezza | — | `POST /api/v1/auth/recovery/security-questions/challenge`, `/reset` | Domande configurate | — | Nessun entry-point UI verificato | INCOMPLETE |
| A10 | 2FA (email + TOTP) | `/settings` | `POST /api/v1/auth/2fa/*` (`enable`,`disable-email`,`setup`,`verify`,`disable`,`confirm`) | — | `tests/auth/twoFactor.test.js` | — | IMPLEMENTED |
| A11 | Blocco account | — | `POST /api/v1/auth/lock-account` | — | — | Endpoint presente, flusso UI non verificato | INCOMPLETE |
| A12 | Profilo (edit) | `/settings`, `/profile/:username` | `GET /api/v1/users/*` | Sessione | `profile.spec.js` | — | IMPLEMENTED |
| A13 | CSRF token | trasparente | `GET /api/v1/auth/csrf-token` | — | — | — | IMPLEMENTED |

### B. Pubblicazioni (tipi realmente implementati)

Origine: tipi UI in [CreatePost.jsx](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/components/Feed/CreatePost.jsx) (`topic` selector) e schema [post.model.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/models/post.model.js).

| # | Tipo pubblicazione | Percorso UI | Endpoint / Socket.IO | Prerequisiti | Test esistenti | Gap | Stato |
|---|---|---|---|---|---|---|---|
| B1 | Post testuale (`insight`) | Feed → Crea → testo | `POST /api/v1/posts/create` | Auth | `posts.spec.js`, `test:posts` | — | IMPLEMENTED |
| B2 | Post media — immagine | Crea → allega file | `POST /api/v1/posts/create` (+ queue upload) | Auth, Cloudinary | `posts.spec.js` | — | IMPLEMENTED |
| B3 | Post media — video | idem | idem | idem | — | — | IMPLEMENTED |
| B4 | Post media — audio/file | idem (`mediaGallery[].type` = `audio`/`file`) | idem | idem | — | — | IMPLEMENTED |
| B5 | Galleria multi-file | Crea → più file | `POST /api/v1/posts/create` | Max 10 file / 50 MB (limite frontend) | — | — | IMPLEMENTED |
| B6 | Poll — testo (`text`) | Crea → categoria `domanda` | `POST /api/v1/posts/create`, `POST /api/v1/posts/:id/poll/vote` | Auth | — | — | IMPLEMENTED |
| B7 | Poll — scelta multipla (`multiple`) | idem | idem | Auth | — | — | IMPLEMENTED |
| B8 | Poll — scala (`scale`) | idem | idem | Auth | — | — | IMPLEMENTED |
| B9 | Export poll | Thread detail | `GET /api/v1/posts/:id/poll/export` | Auth | — | — | IMPLEMENTED |
| B10 | Post con link (`fonte`) | Crea → categoria `fonte` | `POST /api/v1/posts/preview-link` | Auth | — | SSRF risk noto ([urlMetadata.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/utils/urlMetadata.js)) | IMPLEMENTED |
| B11 | Post `integrazione` | Crea → categoria `integrazione` | `POST /api/v1/posts/create` (`integrationSourcePost`) | Post sorgente | — | — | IMPLEMENTED |
| B12 | Post `visione` (orizzonte) | Crea → categoria `visione` | `POST /api/v1/posts/create` (`visionHorizon`) | — | — | — | IMPLEMENTED |
| B13 | Post `thread` (multi-topic) | Crea → categoria `thread` | `POST /api/v1/posts/create` (`targetThreads`) | Thread esistenti | `ThreadSelectionModal` | — | IMPLEMENTED |
| B14 | Visibilità post | Crea → selettore visibilità | campo `visibility` (`public`/`contacts`/`friends_of_friends`) | — | `visibility.spec.js` | — | IMPLEMENTED |
| B15 | Dichiarazione contenuto AI | Crea | `aiDeclaration` nel body | — | — | — | IMPLEMENTED |
| B16 | Stories | — | model `story.model.js` | — | — | Nessun controller/route/UI | INCOMPLETE |
| B17 | Gruppi | — | model `group.model.js` | — | — | Nessun controller/route/UI | INCOMPLETE |
| B18 | VYBE (core entity) | — | model `vybe.model.js` | — | — | Nessun controller/route/UI | INCOMPLETE |

### C. Interazioni

| # | Interazione | Percorso UI | Endpoint / Socket.IO | Prerequisiti | Test esistenti | Gap | Stato |
|---|---|---|---|---|---|---|---|
| C1 | Like post | Feed / Thread detail | `PUT /api/v1/posts/:id/like` | Auth | `tests/models/like.model.unit.test.js` | — | IMPLEMENTED |
| C2 | Lista like post | Thread detail | `GET /api/v1/posts/:id/likes` | Auth | — | — | IMPLEMENTED |
| C3 | Commento | Thread detail (box sticky) e `PostItem` | `POST /api/v1/comments/create`, `GET /api/v1/comments/:postId` | Auth | `comments.spec.js` (2/2) | — | IMPLEMENTED |
| C4 | Edit commento | `CommentItem` (profilo/discussioni) | `PUT /api/v1/comments` | Proprietario | `comments.test.js` (autore 200 / non-autore 403) | — | IMPLEMENTED |
| C5 | Delete commento | `CommentItem` (profilo/discussioni) | `DELETE /api/v1/comments/:commentId` | Proprietario | `comments.test.js` (autore 200 / non-autore 403), `comments.spec.js` | — | IMPLEMENTED |
| C6 | Like commento | Thread detail | `PUT /api/v1/comments/:commentId/like` | Auth | — | — | IMPLEMENTED |
| C7 | Follow / Unfollow | Profilo utente | `POST /api/v1/users/:id/follow`, `.../unfollow` | Auth | `profile.spec.js` | — | IMPLEMENTED |
| C8 | Preferiti / Bookmark | `/favorites` | `GET`/`POST`/`DELETE /api/v1/users/favorites` | Auth | — | — | IMPLEMENTED |
| C9 | Blocco utente | Profilo / Settings | `POST /api/v1/users/:id/block`, `.../unblock` | Auth | — | — | IMPLEMENTED |
| C10 | Mute utente | Profilo / Settings | `POST /api/v1/users/:id/mute`, `.../unmute` | Auth | — | — | IMPLEMENTED |
| C11 | Share / Ispira | Feed / Thread | `POST`/`DELETE /api/v1/posts/:id/share`, model `ispira.model.js` | Auth | — | — | IMPLEMENTED |
| C12 | Report contenuto | Post / Comment | `POST /api/v1/posts/report`, `/api/v1/moderation/*` | Auth | — | — | IMPLEMENTED |
| C13 | Reaction / emoji | — | — | — | — | — | NOT PRESENT |
| C14 | Dislike / Downvote | — | — | — | — | — | NOT PRESENT |
| C15 | Reply annidate (thread di commenti) | — | — | — | — | Solo commenti flat | NOT PRESENT |
| C16 | Hashtag auto-extraction | — | — | — | — | — | NOT PRESENT |
| C17 | Quote / Repost con testo | — | Share presente senza testo aggiuntivo | — | — | — | INCOMPLETE |

### D. Chat (messaggistica E2E cifrata)

> **Crypto in standby**: non modificare algoritmo, derivazione chiavi, ratchet, formato messaggi o chiavi.

| # | Funzionalità | Percorso UI | Endpoint / Socket.IO | Prerequisiti | Test esistenti | Gap | Stato |
|---|---|---|---|---|---|---|---|
| D1 | Lista conversazioni | `/messages` | `GET /api/v1/messages/conversations` | Auth, E2E init | `messages.spec.js` | — | IMPLEMENTED |
| D2 | Apri/crea conversazione | `/messages` | `POST /api/v1/messages/conversations/:userId` | Auth | `messages.spec.js` | — | IMPLEMENTED |
| D3 | Init chiavi E2E | trasparente | `POST /api/v1/conversations/:id/init-e2e` | Crypto ready | `messages.spec.js` | — | IMPLEMENTED |
| D4 | Invio messaggio (realtime) | `/messages` | Socket `sendMessage` (C→S), `sendMessage` (S→C) | Auth, peer autorizzato | `security.socket.test.js` | — | IMPLEMENTED |
| D5 | Upload allegato cifrato | `/messages` | `POST /api/v1/messages/upload-encrypted` | Crypto ready | — | — | IMPLEMENTED |
| D6 | Storico messaggi | `/messages` | `GET /api/v1/messages/:conversationId`, `POST` (send REST) | Auth | `messages.spec.js` | — | IMPLEMENTED |
| D7 | Cancella messaggio | `/messages` | `DELETE /api/v1/messages/:conversationId/:messageId` | Proprietario | — | — | IMPLEMENTED |
| D8 | Segna conversazione letta | `/messages` | `PUT /api/v1/messages/:conversationId/read` | Auth | — | — | IMPLEMENTED |
| D9 | Typing indicator | `/messages` | Socket `typing` / `stopTyping` (C→S + S→C) | Peer autorizzato | — | — | IMPLEMENTED |
| D10 | Read receipt realtime | `/messages` | S: `messageRead`; C emette `readMessages` / ascolta `messagesRead` | — | — | **Mismatch nomi evento C↔S da validare a runtime** | INCOMPLETE |
| D11 | Presenza online | avatar/lista | Socket `getOnlineUsers` (S→C) | Auth | — | — | IMPLEMENTED |
| D12 | Rate limit eventi socket | — | 60 eventi / 10 s per socket | — | `security.socket.test.js` | — | IMPLEMENTED |
| D13 | Autorizzazione peer socket | — | `isPeerAuthorized` (IDOR guard) | Conversazione esistente | `security.socket.test.js` | — | IMPLEMENTED |

### E. Notifiche

Tipi supportati (enum in [notification.model.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/models/notification.model.js)):
`like`, `comment`, `follow`, `mention`, `message`, `reply`.

| # | Funzionalità | Percorso UI | Endpoint / Socket.IO | Prerequisiti | Test esistenti | Gap | Stato |
|---|---|---|---|---|---|---|---|
| E1 | Lista notifiche | `/notifications` | `GET /api/v1/notifications/` | Auth | `notifications.spec.js` | — | IMPLEMENTED |
| E2 | Contatore non lette | badge | `GET /api/v1/notifications/unread-count` | Auth | `notifications.spec.js` | — | IMPLEMENTED |
| E3 | Notifica realtime | toast/badge | Socket `newNotification` (S→C) | Auth | — | — | IMPLEMENTED |
| E4 | Segna singola letta | `/notifications` | `PATCH /api/v1/notifications/:id/read` + Socket `notificationRead` | Auth | — | — | IMPLEMENTED |
| E5 | Segna tutte lette | `/notifications` | `PATCH /api/v1/notifications/read-all` | Auth | — | — | IMPLEMENTED |
| E6 | Elimina notifica | `/notifications` | `DELETE /api/v1/notifications/:id`, `DELETE /` | Auth | — | — | IMPLEMENTED |
| E7 | Web push (PWA) | — | `POST /api/v1/push/*`, `usePushNotifications` | Permesso browser | — | — | IMPLEMENTED |
| E8 | Queue notifiche (BullMQ) | — | `queue notificationQueue` + servizio `notification-worker` | Redis attivo | `qa-notification-queue-real-path.mjs` (A–H), `qa-notification-realtime-crossprocess.mjs` (C) | Disabilitata se `REDIS_DISABLED=true` | IMPLEMENTED |

### F. Funzionalità di supporto (raggiungibili)

| # | Funzionalità | Percorso UI | Endpoint | Test esistenti | Gap | Stato |
|---|---|---|---|---|---|---|
| F1 | Feed home | `/`, `/feed` | `GET /api/v1/posts/feed` | `posts.spec.js` | — | IMPLEMENTED |
| F2 | Feed following | `/feed/following` | `GET /api/v1/posts/feed/following` | — | — | IMPLEMENTED |
| F3 | Feed top | — | `GET /api/v1/posts/feed/top` | — | — | IMPLEMENTED |
| F4 | Explore | `/explore` | (feed/topics) | — | — | IMPLEMENTED |
| F5 | Ricerca | `/search` (entry point `#header-search` in `MainLayout`) | `GET /api/v1/search` | `search.spec.js` (4/4) | — | IMPLEMENTED |
| F6 | Thread (feed) | `/thread/:postId` | `GET /api/v1/threads/*` + Socket `thread_updated` | Auth | — | — | IMPLEMENTED |
| F7 | Topics | `/topics`, `/topics/:id` | `GET /api/v1/topics/:topicId`, `POST /:topicId/join` | Auth | — | — | IMPLEMENTED |
| F8 | Admin (analytics, utenti, post, report, traduzioni) | `/admin/*` | `/api/v1/admin/*`, `/api/v1/admin/analytics/*` | Ruolo admin | `tests/admin.service.test.js` (1 skip, §7) | — | IMPLEMENTED |
| F9 | Feature flags | trasparente | `GET /api/flags/:flagName` | — | — | Fallback locale se `UNLEASH_URL` assente | IMPLEMENTED |
| F10 | Health/Ready | — | `GET /api/v1/health`, `/healthz`, `/readyz` | — | — | — | IMPLEMENTED |
| F11 | Ads | — | `/api/v1/ads/*` | — | — | Route presente | INCOMPLETE |

---

## 4. Comandi di test reali disponibili

Estratti da [package.json root](file:///Users/ettore/Desktop/OFFICINA/VYBE/package.json), [backend/package.json](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/package.json), [frontend/package.json](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/package.json).

### Backend (Jest, ESM)
```bash
cd backend
npm test                 # NODE_OPTIONS='--experimental-vm-modules' npx jest --forceExit --runInBand
npm run test:unit
npm run test:integration
npm run test:auth
npm run test:ci
npm run test:posts
npm run test:coverage
```

### Frontend (Vitest)
```bash
cd frontend
npm test                 # vitest run
npm run test:coverage    # vitest run --coverage
npm run lint
npm run i18n:check
```

### E2E (Playwright, root)
```bash
npx playwright test                                # tutti i project
npx playwright test --project=core                 # regressione funzionale
npx playwright test --project=security             # anti-bot
npx playwright test --headed / --debug / --report
```
Profili webServer (Playwright): backend `core` :5001 (`NODE_ENV=test`, `TOPIC_ACCESS_TEST_BYPASS=true`) e `security` :5002 (`NODE_ENV=development`), frontend :5173 / :5174.

### Smoke runtime frontend
```bash
node scripts/frontend-runtime-smoke.mjs
```

### Queue notifiche — percorso REALE BullMQ/worker (Redis richiesto)
```bash
cd backend
# Redis reale su 127.0.0.1:6379 e Mongo reale su 127.0.0.1:27017
QA_MODE=no-worker   MONGO_URI="mongodb://127.0.0.1:27017/vybe_qa_<RUN_ID>" node scripts/qa-notification-queue-real-path.mjs
QA_MODE=with-worker MONGO_URI="mongodb://127.0.0.1:27017/vybe_qa_<RUN_ID>" node scripts/qa-notification-queue-real-path.mjs
QA_MODE=redis-down REDIS_PORT=6399 MONGO_URI="mongodb://127.0.0.1:27017/vybe_qa_<RUN_ID>" node scripts/qa-notification-queue-real-path.mjs
```
`jest.config.cjs` mappa `bullmq`/`ioredis` ai mock → il percorso reale **non** è esercitabile
dentro jest: per questo l'harness è uno script standalone. Se Redis non è raggiungibile esce con
`BLOCKED`/SKIP (nessun falso verde). Dettagli e risultati in §15.3.

---

## 5. Registro skip / fixme esistenti

> **Riallineamento al candidato `bf844a92e8cdc9c384978a19d0b384f0f790f46f` (2026-11-01).** Le
> tabelle storiche di questa sezione descrivono il working tree del **repo principale**
> (`/Users/ettore/Desktop/OFFICINA/VYBE`, non versionato), **non** il checkout di questo ciclo.
> Lo stato **effettivo** nel candidato è quello sotto; il conteggio storico ("3", "2 attivi") **non
> è riproducibile** da `bf844a9`.

**Stato al candidato `bf844a9` (snapshot del ciclo §19 — storico, non aggiornato da questa integrazione):**

| File | Riga | Tipo | Motivo |
|---|---|---|---|
| [e2e/posts.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/e2e/posts.spec.js#L77) | 77 | `test.fixme` | `TODO(e2e-gap)`: l'eliminazione post da parte dell'autore **non è esposta nel prodotto** (`deletePost` è admin-only). Nessuna feature inventata in QA. |
| [e2e/comments.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/e2e/comments.spec.js#L12) | 12, 39 | `test.fixme` | `TODO(e2e-drift)`: la home renderizza `PostCard` (`<textarea>` + button "Invia"), i test usano `input[type=text]` + `submit`. |
| [e2e/search.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/e2e/search.spec.js#L13) | 13, 23 | `test.fixme` | `TODO(e2e-gap)`: `#header-search` **non è montato** in nessun layout (nessun entry point di ricerca). |
| [backend/tests/admin.service.test.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/tests/admin.service.test.js#L212) | 212 | `it.skip` | `deletePost` + `syncPostDelete` |

**Totale al candidato `bf844a9`: 5 `test.fixme` E2E** (posts ×1, comments ×2, search ×2) **+ 1 `it.skip` backend**.
A runtime i 5 fixme valgono **2 esecuzioni saltate per profilo** (×2 profili = **10 esecuzioni skipped**,
§17.3).

> **Aggiornamento — integrazione Gruppo 1 (branch `integration/search-comments`, base `48f0190`, 2026-11-03).**
> Nel **working tree** di questa branch i **4 `test.fixme` di ricerca e commenti sono chiusi**: i file
> `e2e/search.spec.js` e `e2e/comments.spec.js` non contengono più `test.fixme` e i test corrispondenti
> sono **attivi e passati** (§20, §17.3 aggiornato). Questa chiusura esiste **solo nel working tree**:
> **non esiste ancora un commit** che la contenga (principio: base `48f0190`).
>
> **Stato effettivo nel working tree `integration/search-comments` (base `48f0190`):**
>
> | File | Riga | Tipo | Motivo |
> |---|---|---|---|
> | [e2e/posts.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/e2e/posts.spec.js#L77) | 77 | `test.fixme` | **RESTA SEPARATO** — `TODO(e2e-gap)`: delete-post autore **non esposto dal prodotto**. Non toccato da questa integrazione. |
> | [backend/tests/admin.service.test.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/tests/admin.service.test.js#L212) | 212 | `it.skip` | `deletePost` + `syncPostDelete` — invariato. |
>
> **Totale nel working tree della branch: 1 `test.fixme` E2E + 1 `it.skip` backend.** I `test.fixme`
> `TODO(e2e-drift)`/`TODO(e2e-gap)` di `comments.spec.js` e `search.spec.js` risultano **chiusi** (§20).
> **Nessun gap chat o fixme fuori dal perimetro ricerca/commenti è dichiarato risolto.**

> **Sezioni storiche — NON RIPRODUCIBILI da `bf844a9`.** Il registro sotto e le successive
> tabelle "bonifica fixme" (§13, §15) citano file assenti in questo checkout e in ogni commit
> (`git log --all`): `e2e/chat-reconnect.spec.js`, `e2e/authorization.spec.js`, `e2e/chat-realtime.spec.js`,
> `e2e/chat-isolation.spec.js`, `backend/tests/mediaUpload.integration.test.js`,
> `frontend/src/redux/store.switch-user.test.js`, `frontend/src/redux/userSlice.bootstrap.test.js`.
> Le relative asserzioni di "fixme chiusi" **valgono solo per il working tree del repo principale**.

| File (storico, repo principale) | Riga | Tipo | Motivo |
|---|---|---|---|
| `e2e/chat-reconnect.spec.js` | 134 | `test.fixme` | `TODO(e2e-gap)`: riavvio controllato del backend QA **non orchestratabile** dall'interno di un test Playwright (il `webServer` è di proprietà del runner). **File assente nel candidato.** |

Bonificati nel ciclo pubblicazioni/interazioni — **solo nel repo principale, non riproducibile qui**
(fixme chiusi, **nessun nuovo skip**):

| File | Prima | Ora (repo principale) | Note |
|---|---|---|---|
| `e2e/comments.spec.js` | 2 `test.fixme` | 2 test attivi | **Nel candidato `bf844a9` i 2 `test.fixme` sono ancora presenti** (r. 12, 39). |
| `e2e/search.spec.js` | 2 `test.fixme` | 4 test attivi | **Nel candidato `bf844a9` i 2 `test.fixme` sono ancora presenti** (r. 13, 23). |

---

## 6. Ambiente QA isolato (definizione — da attuare, non ancora creato)

| Requisito | Definizione |
|---|---|
| Database dedicato | `vybe_qa_<RUN_ID>` su Mongo locale, **mai** il DB applicativo. Nessuna cancellazione di DB/volumi esistenti. |
| Identificatore run | `RUN_ID = $(date -u +%Y%m%dT%H%M%SZ)-<short-random>` esportato in env; prefisso su ogni dato creato |
| Account | **A** (autore), **B** (interagente), **C** (osservatore/estraneo per test IDOR). Email sintetiche: `qa+<RUN_ID>+a@vybe.local` ecc. |
| Dati personali reali | **Nessuno**. Solo dati sintetici, coerenti con validazione signup (`name`, `surname`, `age`, `country`, `sex`) |
| Cleanup | Limitato ai soli documenti con `qaRunId == RUN_ID` (o al DB `vybe_qa_<RUN_ID>`), mai drop di collezioni condivise |
| Crypto | Nessuna modifica: usare chiavi generate dalla run e scartarle a fine run |

### Naming proposto
- Account: `qa_a_<RUN_ID>`, `qa_b_<RUN_ID>`, `qa_c_<RUN_ID>`
- Contenuti: prefisso testuale `[QA <RUN_ID>]` su titoli/contenuti per il cleanup mirato
- Conversazioni: `participantsKey` derivato dagli utenti A/B della stessa run

---

## 7. Profilo di collaudo production-like (definizione)

Obiettivo: verificare i percorsi reali **senza scorciatoie**.

| Aspetto | Regola |
|---|---|
| Autorizzazione | **Nessun bypass**. `req.cookies.token` obbligatorio; verificare 401/403 reali |
| Topic access | **`TOPIC_ACCESS_TEST_BYPASS=false`** — verificare `requireTopicMembership` reale |
| Anti-bot | **CAPTCHA/Turnstile attivi** (`DISABLE_*` non impostate), guardie signup attive |
| Rate limit | **Attivo** (`DISABLE_RATE_LIMIT` non impostata) |
| Redis/BullMQ | **Attivi** (worker reali) per validare notifiche e queue |
| Moderazione AI | `AI_MODERATION_MODE=strict` |
| Crypto | Reale, con chiavi generate in-run (no mock di `crypto.js`) |
| Mock | Ammessi **solo** in unit/integration. **Vietati** nel collaudo finale |
| Config base | Partire da `.env.production.example`; nessun valore segreto versionato |

**Nota onesta**: il profilo sopra è una *definizione operativa*, non un risultato. Non è ancora
stato eseguito un giro di collaudo con questo profilo.

---

## 8. Proposta di consolidamento del working tree (task 4)

Il working tree è sporco → **stop prima di qualsiasi branch/commit**. Consolidamento proposto,
in attesa di approvazione, senza operazioni distruttive:

1. **Classificare** i 5 file modificati per tema:
   - *CI/hardening*: `.github/workflows/ci.yml`, `playwright.config.js`, `backend/tests/rateLimiter.isolated.test.js`
   - *Frontend dipendenze*: `frontend/package.json`, `frontend/package-lock.json`
2. **Rivalidare i segreti** in `TEST_REPORT_E2E.md` prima di qualunque versionamento; decidere se
   redigere le credenziali di test o escludere il file dal commit.
3. **Decidere** l'inclusione di `scripts/frontend-runtime-smoke.mjs` (utile alla CI) vs i report
   (`REPORT_FIX.md`, `TEST_REPORT_*.md`, `RAPPORTO_DUE_DILIGENCE_VYBE.pdf`).
4. **Committare su branch dedicata** (es. `qa/baseline-YYYYMMDD`, creata **dopo** il via libera)
   con commit **atomici per tema**, **senza** `--no-verify`.
5. Allineare o meno a `origin/HEAD` (17 commit indietro) **solo dopo** decisione esplicita.

> Nessuna di queste azioni è stata eseguita. Richiede conferma dell'utente.

---

## 9. Sintesi per stato

| Stato | Voci |
|---|---|
| **IMPLEMENTED** | A1–A8, A10, A12, A13; B1–B15; C1–C12; D1–D13; E1–E8; F1–F10 |
| **INCOMPLETE** | A9, A11; B16–B18; C17; F11 |
| **NOT PRESENT** | C13, C14, C15, C16 |
| **DISABLED BY CONFIG** | AI moderation `disabled` in dev/test |

> **Aggiornamento (2026-10-31, §15/§15.9)**: **D10** passa a **IMPLEMENTED** (read receipt realtime
> allineato a `messageRead`, verificato a runtime in `e2e/chat-realtime.spec.js`). **E8** passa a
> **IMPLEMENTED**: la queue BullMQ con Redis attivo è consumata dal nuovo servizio
> `notification-worker` (processo separato, Mongo connesso prima del consumo, consegna realtime
> via adapter Redis). Difetto §15.4 **risolto e verificato** (test A–H, §15.9).

## 10. Sprint auth/sessione — esiti, remediation e test (2026-10-18)

Obiettivo: percorso completo registrazione → sessione autenticata, desktop e mobile.
Vincoli rispettati: crypto in standby, nessun push/merge/deploy, nessun bypass di auth/conferma
email/anti-bot/topic access, nessuna asserzione indebolita, nessun nuovo skip/fixme.

### 10.1 Scenario → risultato → test

| # | Scenario | Risultato | Evidenza |
|---|---|---|---|
| 1 | Apertura pagina registrazione | **OK** | Smoke runtime: `#root` 26749 char, 8 input, nessun crash |
| 2 | Validazione campi (form signup) | **OK (client)** | [Signup.jsx](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/pages/Signup.jsx) `validate()`; coperta indirettamente dal fill E2E |
| 3 | Registrazione nuovo account | **OK** | `auth.spec.js` + `auth-signup-flow.spec.js` (desktop e mobile) |
| 4 | Gestione email/username duplicati | **OK (email)** | `auth.spec.js` → resta su `/signup` |
| 5 | Messaggi di errore comprensibili | **OK (parziale)** | `fieldErrors` per campo; nessun test dedicato per ogni ramo |
| 6 | Conferma email | **NON VERIFICATA** | Nessun mail catcher disponibile (§10.3); non richiesta in dev/test |
| 7 | Login corretto | **OK** | `auth.spec.js`; `auth-signup-flow.spec.js` (dopo signup reale) |
| 8 | Login con password errata | **OK** | `auth.spec.js` → resta su `/login` |
| 9 | Persistenza dopo refresh | **OK** | `auth-signup-flow.spec.js` step 3 (reload) |
| 10 | Accesso diretto a route protetta | **OK** | `auth-signup-flow.spec.js` step 4 (`/notifications`) |
| 11 | Refresh sessione (trasparente) | **OK (per codice)** | Interceptor axios; non esercitato via E2E |
| 12 | Logout | **OK** | `logout.spec.js` + `auth-signup-flow.spec.js` step 5 |
| 13 | Route protette dopo logout | **OK** | `auth-signup-flow.spec.js` step 6 (`/settings` → `/login`) |
| 14 | Cambio utente senza dati Redux/socket precedenti | **OK** | `frontend/src/redux/store.switch-user.test.js` (3/3) |

### 10.2 Bug corretti

| Bug | File | Causa | Fix |
|---|---|---|---|
| JWT **fail-open** su revoca | [tokenBlacklist.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/services/tokenBlacklist.js), [isAuth.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/middlewares/isAuth.js), [checkTokenRevocation.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/middlewares/checkTokenRevocation.js), [socket/index.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/socket/index.js) | Redis non pronto ⇒ `isRevoked` restituiva `false` (autorizzazione implicita); chiave legacy `blacklist:<token>` mai scritta | Revoca **fail-closed**: token revocato ⇒ 401, servizio revoca indisponibile ⇒ 503 `SERVICE_UNAVAILABLE`; rimossa la chiave morta su HTTP e socket |
| Dati dell'utente precedente persistevano al cambio account | [store.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/redux/store.js) | Solo `userSlice`/`messagesSlice` si azzeravano; gli 8 slice account-scoped restavano popolati | `rootReducer` che azzera gli slice account-scoped su logout/login/logout-all/delete-account |
| `SameSite=None` indiscriminato sui cookie auth | [cookie.helper.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/utils/cookie.helper.js) | Scelta cross-site forzata anche in sviluppo | `COOKIE_SAMESITE` (lax/strict/none); default `Lax` in dev, `None`+`Secure` in produzione cross-site (documentato nel file) |

### 10.3 Prerequisiti di configurazione mancanti (bloccanti il collaudo "reale")

| Prerequisito | Stato rilevato | Impatto |
|---|---|---|
| Mail catcher (Mailpit) | **Assente**: no Docker daemon, no binario, porte 1025/8025 libere | L'invio di email di conferma/reset **non è verificato**; nessun mock usato, nessuna manipolazione del DB |
| Mail catcher in CI | **Assente**: il servizio CI è solo MongoDB (SMTP placeholder solo per `validate-env`) | In CI l'invio email non è realmente esercitato |
| Pulizia porte E2E | Processo **stale su :5001** (`node index.js`, `env=development`) | `reuseExistingServer` in locale riuserebbe un backend con env sbagliato → falsi risultati |
| Provider email di produzione | Non configurato in locale | Resta demandato a sandbox/Resend/SMTP reale |

### 10.4 Dipendenze esterne: reali vs simulate

| Componente | Natura nel collaudo |
|---|---|
| MongoDB locale (:27017) | **Reale** (nessun mock) |
| Backend Express + controller/service | **Reale** |
| Frontend build Vite + browser Chromium | **Reale** |
| Redis / BullMQ | **Simulato** (`REDIS_DISABLED=true` ⇒ client mock con `isReady:true`) |
| Rate limit | **Disattivato** (`DISABLE_RATE_LIMIT`) |
| Anti-bot signup / Turnstile | **Disattivato** (`NODE_ENV=test`) |
| Topic access | **Bypassato** (`TOPIC_ACCESS_TEST_BYPASS=true`) — solo profilo `core` |
| Invio email | **Non esercitato** (nessun catcher) |

### 10.5 Comandi eseguiti ed esito

| Comando | Esito |
|---|---|
| `cd backend && npm run test:auth` | **22 suite / 159 test passati** |
| Test mirati `isAuth.unit.test.js` + `checkTokenRevocation.test.js` | **14/14 passati** |
| `cd frontend && npx vitest run` | **52 file / 185 test passati** |
| `cd frontend && npm run build` | **OK** |
| `node scripts/frontend-runtime-smoke.mjs` | **OK** (6/6 PASS, nessuna pagina bianca) |
| E2E `core` — `auth-signup-flow.spec.js` (stack isolato :5011/:5173) | **2/2 passati** (desktop + mobile) |
| E2E `core` — `auth.spec.js` + `logout.spec.js` | **6/6 passati** |

> Lo stack E2E è stato avviato a mano (backend `NODE_ENV=test` su :5011, frontend dev :5173 con
> proxy → :5011) per **non** riusare il processo stale su :5001. Nessun processo esistente è stato
> terminato solo perché occupava una porta.

### 10.6 Divergenza d'ambiente rilevata (da non confondere con un fix)

[auth.controllers.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/controllers/auth.controllers.js#L58-L62)
imposta i cookie di sessione **solo** con `NODE_ENV=test`. Nel profilo E2E `core` questo rende
l'utente autenticato subito dopo il signup, **mascherando** il comportamento di produzione
(nessuna sessione finché l'email non è confermata). Documentato nel test, che azzera la sessione
lato browser prima del login esplicito. Non modificato: è un'affordance di test dichiarata.

### 10.7 Comportamento socket su indisponibilità del servizio di revoca

[useSocket.jsx](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/hooks/useSocket.jsx#L162-L175)
esegue `logoutUser()` solo per `Authentication error` / `Token missing`. Il nuovo messaggio
`Auth service unavailable` (indisponibilità temporanea) **non** provoca logout: scelta coerente col
fail-closed lato server e con l'assenza di loop logout/login.

---

## 11. Sprint pubblicazioni/interazioni — esiti (2026-10-31)

Obiettivo: verificare/correggere le pubblicazioni e le interazioni **esistenti** tramite l'interfaccia
reale. Vincoli rispettati: nessuna nuova feature, nessun redesign, nessuna modifica crypto, nessun
push/deploy, nessuna asserzione indebolita, nessun nuovo skip.

### 11.1 Superfici di commento (3 distinte) — riallineamento dei test

| Superficie | Componente | Azioni presenti | Test |
|---|---|---|---|
| Home feed | [PostCard.jsx](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/components/Feed/PostCard.jsx) (`#post-<id>`) | commento inline (no delete) | — |
| Profilo / discussioni | [PostItem.jsx](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/components/Feed/PostItem.jsx) → `CommentItem.jsx` | commento + **edit/delete/like** | `comments.spec.js` test 2 |
| Dettaglio thread `/thread/:postId` | [ThreadDetail.jsx](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/pages/ThreadDetail.jsx) (box sticky) | commento + like/rispondi/segnala | `comments.spec.js` test 1 |

### 11.2 Difetti di prodotto corretti

| Bug | File | Causa | Fix |
|---|---|---|---|
| Click sulla sezione commenti della card apriva il thread | [PostItem.jsx](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/components/Feed/PostItem.jsx#L396-L404) | la root `<article>` ha `onClick` di navigazione; la sezione commenti non fermava la propagazione, quindi form/azioni commento facevano scattare la navigazione | `onClick={(e) => e.stopPropagation()}` sul wrapper della sezione commenti |
| Like/commento: `updateInteractionHistory` falliva sempre | [engagementScore.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/services/engagementScore.js#L173-L198) | `updateOne` con `$push` **e** `$pull` sullo stesso campo `events` ⇒ Mongo error 40 *"would create a conflict at 'events'"*; l'upsert non aggiornava mai `count`/`weeklyCount`/`lastAt` | upsert e potatura (`$pull`) separati in due operazioni |

### 11.3 Test aggiunti / riallineati

| Test | Prima | Ora |
|---|---|---|
| [e2e/comments.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/e2e/comments.spec.js) (2 test) | 2 `test.fixme` | 2 attivi — **6/6** con `--repeat-each=3` |
| [e2e/search.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/e2e/search.spec.js) (4 test) | 2 `test.fixme` | 4 attivi — **4/4** |
| [backend/tests/comments.test.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/tests/comments.test.js) "non-author delete" | assente | aggiunto (**403** + documento intatto) — **8/8** |

Il test di creazione commento nel thread è stato **rafforzato**: attende la reale `POST /api/v1/comments/create`,
verifica che il box venga svuotato e cerca il contenuto nel nodo `<p>` (non nella `<textarea>`),
eliminando un falso positivo in cui `getByText` matchava il valore dell'input.

### 11.4 Comandi ed esito

| Comando | Esito |
|---|---|
| `npx playwright test --project=core` | **30 passed, 1 skipped** (gap prodotto: delete-post autore) — +3 nuovi test authz A/B/C (§13.2) |
| `backend` jest `engagementScore` | **6/6** |
| `backend` jest `tests/comments.test.js` | **8/8** |
| `backend` jest `mediaUpload.integration.test.js` | **3/3** (§13.1) |
| `backend` jest `security.authorization.test.js` + `comments.test.js` + `urlMetadata.unit.test.js` + `moderation.unit.test.js` + `aiModeration.resilience.test.js` + `mediaUpload.integration.test.js` | **6 suite / 112 test passati** (§13.3) |

### 11.5 Residui onesti (stato aggiornato al §13)

- ~~Upload media su sandbox reale~~ → **parzialmente chiuso** (§13.1): provider LOCALE reale esercitato end-to-end (fs + serving + persistenza), senza mock del provider. **Resta residuo** il provider Cloudinary **reale** (richiede credenziali/account esterni, non deterministico in CI).
- **Onboarding topic senza `TOPIC_ACCESS_TEST_BYPASS`**: il profilo E2E `core` mantiene il bypass per gli altri spec; il nuovo spec authz (§13.2) usa **l'onboarding reale** (self-join `GET /topics/:id`). Il collaudo production-like completo (§7) resta **da eseguire**.
- ~~Autorizzazioni A/B/C end-to-end~~ → **chiuso** (§13.2): aggiunta matrice E2E dedicata con account A/B/C isolati.
- **Eliminazione post da autore**: capability non esposta dal prodotto (gap, non regressione).

---

## 12. Sprint auth/sessione — re-run con mail catcher reale (2026-10-31)

Obiettivo: percorso completo registrazione → sessione autenticata, desktop e mobile, con
**verifica reale dell'email di conferma** (mail catcher locale). Vincoli rispettati: crypto in
standby, nessun push/merge/deploy, nessun bypass di auth/conferma email/anti-bot/topic access,
nessuna asserzione indebolita, nessun nuovo skip/fixme.

La differenza principale rispetto a §10 è che questa run **chiude il residuo #6 di §10.1**: la
conferma email è stata verificata end-to-end con un SMTP reale catturato da MailDev (nessun mock,
nessuna modifica manuale del database).

### 12.1 Scenario → risultato → test

| # | Scenario | Risultato | Evidenza / test |
|---|---|---|---|
| 1 | Apertura pagina registrazione | **OK** | Smoke runtime `/signup` → HTTP 200, `#root` 26749 char, 8 input |
| 2 | Validazione campi (form signup) | **OK** | [Signup.jsx](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/pages/Signup.jsx) `validate()`; E2E `auth-signup-flow.spec.js` compila tutti i campi reali |
| 3 | Registrazione nuovo account | **OK** | E2E `auth-signup-flow.spec.js` (desktop **e** mobile) + signup HTTP reale → 201 |
| 4 | Email duplicata | **OK** | HTTP reale → 400 `VALIDATION_ERROR`, field `email`, "Email già registrata. Prova ad accedere." |
| 4b | Username duplicato | **OK** | HTTP reale → 400, field `username`, "Nome utente già in uso. Scegli un altro." |
| 5 | Messaggi di errore comprensibili | **OK** | password debole → lista `data.errors[]` per regola; email malformata → field `email` "Email non valida" |
| 6 | **Conferma email (reale)** | **OK** | MailDev: email "Conferma la tua iscrizione — VYBE" → `GET /auth/confirm?token=` → 302 `/welcome`; login post-conferma → `isVerified:true` |
| 7 | Login corretto | **OK** | HTTP reale + E2E `auth-signup-flow.spec.js` step 2 |
| 8 | Login con password errata | **OK** | HTTP reale → 400 `INVALID_CREDENTIALS`; E2E `auth.spec.js` resta su `/login` |
| 9 | Persistenza dopo refresh | **OK** | E2E `auth-signup-flow.spec.js` step 3 (`page.reload`) |
| 10 | Accesso diretto a route protetta | **OK** | E2E step 4 (`/notifications` senza rimbalzo su `/login`) |
| 11 | Refresh sessione (trasparente) | **OK (per codice)** | interceptor axios; non esercitato via E2E |
| 12 | Logout | **OK** | E2E `logout.spec.js` + `auth.spec.js`; HTTP reale con clear-cookie (`Expires=Thu, 01 Jan 1970`) |
| 13 | Route protette dopo logout | **OK** | HTTP `/me` → 401 `AUTH_MISSING`; E2E step 6 (`/settings` → `/login`) |
| 14 | Cambio utente senza dati Redux/socket precedenti | **OK** | [store.switch-user.test.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/redux/store.switch-user.test.js) 3/3 (reset slice su logout/login); socket: [useSocket.jsx](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/hooks/useSocket.jsx#L59-L66) disconnette su `!currentUser` |
| 15 | Anti-bot honeypot (sviluppo) | **OK** | HTTP reale con `#signup-website` valorizzato → 400 `BOT_DETECTED` |
| 16 | Anti-bot timing (sviluppo) | **OK** | HTTP reale con submit < `SIGNUP_MIN_FILL_MS` → 400 `BOT_DETECTED` |
| 17 | Bootstrap frontend (no pagina bianca) | **OK** | Smoke: `#root` 26749 char, nessun crash React; [userSlice.bootstrap.test.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/redux/userSlice.bootstrap.test.js) 4/4 (`/me` 401/503/rete → `isInitialized:true`, nessun loading infinito) |

### 12.2 Bug corretto in questo ciclo

| Bug | File | Causa | Fix |
|---|---|---|---|
| **Leak di campi interni sensibili** nella risposta `POST /api/v1/auth/signup` (e in `GET /auth/me`) | [sanitizeUser.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/utils/sanitizeUser.js) | `sanitizeUser` rimuoveva solo `password`/`resetOtp`/`resetOtpExpires`. I campi con `select:false` del model **riappaiono** quando l'oggetto sanificato è il documento appena creato/aggiornato in memoria (es. `verifyOtp` = hash bcrypt, `verifyOtpExpires`, `emailHash`, `refreshTokenFamily`, `twoFactorSecret`, `twoFactorBackupCodes`, `securityQuestions`, `encryptedPrivateKey`). Il controllo a livello HTTP è l'unica garanzia | rimozione estesa dei campi sensibili nell'oggetto restituito |

**Test di regressione aggiunto**: [auth.controllers.test.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/tests/auth.controllers.test.js) → `POST /api/v1/auth/signup non espone campi interni sensibili` (verifica l'assenza di 11 campi nella risposta). Verifica HTTP aggiuntiva: `SENSITIVE_LEAK: NONE` sul payload reale.

> Nota di non-regressione: `email` è **mantenuta** nel payload (il frontend la usa). Il frontend non
> consuma `emailHash`/`verifyOtp`/`refreshTokenFamily`/`securityQuestions` (grep su `frontend/src`):
> il fix non rompe alcun consumatore.

### 12.3 Prerequisiti di configurazione (per il collaudo "reale")

| Prerequisito | Stato in questa run | Impatto se assente |
|---|---|---|
| Mail catcher SMTP locale | **Presente**: MailDev 3.0.0 (SMTP :1025, web :1080) | La conferma email non è verificabile; **non** si sostituisce con un mock |
| API MailDev per lettura email | `GET /api/email` (in MailDev 3.x; **non** `/email`) | Lettura della casella impossibile |
| `FORCE_REAL_MONGO=true` + Mongo locale | **Presente** (:27017) | `tests/setup.js` usa `mongodb-memory-server`, il cui download del binario può bloccarsi |
| `FRONTEND_URL` per il redirect di conferma | Da impostare (default `http://localhost:5173`) | Il redirect post-conferma va a `FRONTEND_URL`, **non** a `CONFIRMATION_BASE_URL` (usata per il link nella mail) |
| Env email (`EMAIL_PROVIDER=smtp`, `SMTP_HOST`, `SMTP_PORT`, `EMAIL_FROM`) | Da impostare esplicitamente | Senza, `SmtpProvider` tenta l'host di default e fallisce (`ENOTFOUND`) |

### 12.4 Dipendenze esterne: reali vs simulate

| Componente | Natura in questa run |
|---|---|
| MongoDB locale (:27017) | **Reale** |
| Backend Express + controller/service | **Reale** |
| Frontend build Vite + browser Chromium | **Reale** |
| **Invio email di conferma (SMTP → MailDev)** | **Reale** (catturato su :1025, letto via `/api/email`) |
| Redis / BullMQ | **Simulato** (`REDIS_DISABLED=true` ⇒ client mock `isReady:true`) |
| Rate limit | **Disattivato** (`DISABLE_RATE_LIMIT`) |
| Anti-bot signup / Turnstile | **Disattivato** solo nel profilo E2E `core` (`NODE_ENV=test`); **verificato attivo** via HTTP in `development` (honeypot + timing) |
| Topic access | Bypassato **solo** nel profilo `core`; il collaudo production-like (§7) resta da eseguire |
| Moderazione AI | `disabled` in dev/test |

### 12.5 Comandi eseguiti ed esito

| Comando | Esito |
|---|---|
| `backend` jest `--testPathPattern='auth|isAuth|checkTokenRevocation|tokenBlacklist'` | **23 suite / 164 test passati** |
| `backend` jest `isAuth.unit.test.js` + `checkTokenRevocation.test.js` | **14/14 passati** (503 fail-closed, 401 revocato, recupero Redis) |
| `backend` jest `auth.controllers.test.js` (regressione `sanitizeUser`) | **6/6 passati** |
| `cd frontend && npx vitest run` | **52 file / 185 test passati** |
| `cd frontend && npm run build` | **OK** |
| `node scripts/frontend-runtime-smoke.mjs` | **6/6 PASS** (nessuna pagina bianca) |
| `npx playwright test --project=core auth-signup-flow.spec.js auth.spec.js logout.spec.js` | **8/8 passati** (desktop + mobile) |
| Verifica HTTP reale signup (leak campi) | **`SENSITIVE_LEAK: NONE`** |

### 12.6 Residui onesti (non risolti / non coperti)

- **Error handler in `development`/`test`** → [app.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/app.js#L452-L472) include `error` e `stack` nella risposta JSON. **Non è un leak di produzione** (il ramo `production` restituisce solo `code`/`message`/`field`); resta un'affordance di debug. Non modificato (vincolo modifiche minime).
- **Redirect post-conferma governato da `FRONTEND_URL`**: configurazione, non bug. `CONFIRMATION_BASE_URL` costruisce il **link nella mail**; `FRONTEND_URL` costruisce la **destinazione del redirect**.
- **Cambio utente via UI**: coperto a livello Redux (`store.switch-user.test.js`) e per codice sul socket; **manca** un E2E dedicato "logout A → login B → nessun dato di A" con due account reali.
- **Mail nell'E2E `core`**: il backend E2E gira con `NODE_ENV=test` e SMTP placeholder → l'email fallisce ed è **gestita** (log `confirmation email failed outside production`); l'invio reale è verificato a parte (run HTTP + MailDev, §12.3/12.4), non nell'E2E.
> **Profilo production-like (§7)** con Redis/queue reali e `TOPIC_ACCESS_TEST_BYPASS=false`: resta **da eseguire**.

---

## 13. Ciclo pubblicazioni/interazioni — chiusure (2026-10-31)

Vincoli rispettati: nessuna nuova feature, nessun redesign, nessuna modifica crypto, nessun
push/deploy, nessuna asserzione indebolita, **nessun nuovo skip/fixme**. Restano **2** gli
skip/fixme censiti (§5).

### 13.1 Media — upload su provider LOCALE reale (nessun mock del provider)

File: [backend/tests/mediaUpload.integration.test.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/tests/mediaUpload.integration.test.js) — **3/3**.

| # | Caso | Esito |
|---|---|---|
| 1 | `POST /api/v1/posts/create` multipart con JPEG reale (header `ff d8 ff`) | **201**; `mediaType=image`; `mediaUrl=/public/uploads/image_<hex>.webp`; `mediaPublicId=image_<hex>`; Post +1 |
| 2 | L'asset è davvero scritto su disco nel provider locale e **servito** dal backend | file presente in `backend/public/uploads`, `GET` → **200** `image/webp` |
| 3 | Persistenza | il Post riletto dal DB conserva `mediaUrl`/`mediaPublicId`/`mediaType` |
| 4 | File non valido (`text/plain`) | **400**, nessun Post creato |
| 5 | Dimensione eccessiva (11 MB sul percorso avatar, tetto 10 MB) | **400** |
| 6 | Cleanup | solo gli asset QA creati dalla run (temp + upload) vengono rimossi in `afterAll` |

**Limiti dichiarati (onestà di collaudo)**:
- Il provider di storage esercitato è quello **LOCALE** (fs): **non è un mock del provider**.
  Il provider Cloudinary **reale** **non** è esercitato (richiede account/credenziali esterne e
  non è deterministico in CI) → **residuo**.
- `sharp` è mockato **globalmente** da [jest.config.cjs](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/jest.config.cjs#L70)
  (`moduleNameMapper`), quindi la **transcodifica** produce uno stub binario: **non** si
  asserisce contenuto/qualità dell'immagine. Sono invece **reali** la MIME detection sui byte
  d'ingresso, la scrittura sul provider, il serving HTTP e la persistenza.
- In ESM nativo (senza `transform`) `jest.mock` **non** è hoistato e **non** può sovrascrivere
  `moduleNameMapper`: non è possibile iniettare la `sharp` reale per-file. Documentato per non
  dichiarare una copertura superiore a quella effettiva.

### 13.2 Autorizzazioni A/B/C — nuova matrice E2E dedicata

File: [e2e/authorization.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/e2e/authorization.spec.js) — **3/3** (`--project=core`).

| # | Caso | Esito |
|---|---|---|
| 1 | B (estraneo) elimina/modifica il commento di A | **403** su `DELETE` e `PUT`; commento invariato nel `GET /comments/:postId` |
| 2 | A elimina il **proprio** commento | **200**; il commento sparisce dalla vista (`GET /comments/:postId`) |
| 3 | Like: contatore ≠ raddoppiato | dopo **un** like di B → `likes.length == 1`; stabile su **3 letture consecutive** (refresh); C aggiunge like → **2** utenti distinti, **nessun duplicato** |
| 4 | C e B (non-contatti) vs post `contacts` di A | il marker **non** compare nei loro feed; l'autore A lo vede sempre |

Prerequisito usato: **onboarding reale** (`GET /api/v1/topics/:topicId` → self-join level 1) —
**non** `TOPIC_ACCESS_TEST_BYPASS`.

### 13.3 Moderazione — policy mantenuta attiva

Nessuna moderazione disattivata per ottenere test verdi. Copertura esistente, **verde**:
- [backend/tests/moderation.unit.test.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/tests/moderation.unit.test.js) — content moderator, revisione admin, regole adattive, detection AI, tier.
- [backend/tests/aiModeration.resilience.test.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/tests/aiModeration.resilience.test.js) — modalità, **AI offline** (`strict` → 503 / `async` → `pending`), timeout, retry con backoff, circuit breaker, AI online, privacy dei log.
- `AI_MODERATION_MODE=disabled` **solo** in dev/test (log applicativo lo dichiara); `strict` in produzione.

### 13.4 Comandi ed esito

| Comando | Esito |
|---|---|
| `npx playwright test --project=core` | **30 passed, 1 skipped** (skip = gap prodotto delete-post autore) |
| `npx playwright test --project=core authorization.spec.js` | **3/3** |
| `backend` jest `mediaUpload.integration.test.js` | **3/3** |
| `backend` jest `mediaUpload.integration.test.js security.authorization.test.js comments.test.js urlMetadata.unit.test.js moderation.unit.test.js aiModeration.resilience.test.js` | **6 suite / 112 test passati** |

### 13.5 Residui onesti (aperti)

- **Provider Cloudinary reale**: non esercitato (nessuna credenziale sandbox / non deterministico in CI).
- **Transcodifica immagine reale**: `sharp` è stubbata globalmente dalla config Jest.
- **Modifica/eliminazione post da autore**: capability non esposta dal prodotto (gap, non regressione).
- **Profilo production-like completo (§7)** con Redis/queue reali e `TOPIC_ACCESS_TEST_BYPASS=false` su tutti i flussi: resta **da eseguire**.

---

## 14. Proposta di commit — senza push

Branch proposta (da creare **solo dopo via libera**): `qa/pubblicazioni-interazioni`.
**Nessun** `git push`, **nessun** deploy, **nessun** merge. Working tree **sporco** come da §1.

Commit **atomici per tema**:

| # | Messaggio proposto | File principali |
|---|---|---|
| 1 | `fix(ssrf): valida destinazione effettiva e redirect in urlMetadata (IP/loopback/link-local/DNS rebinding)` | `backend/utils/urlMetadata.js`, `backend/tests/urlMetadata.unit.test.js` |
| 2 | `fix(interactions): separa $push/$pull in updateInteractionHistory e stopPropagation sulla sezione commenti` | `backend/services/engagementScore.js`, `frontend/src/components/Feed/PostItem.jsx` |
| 3 | `feat(search): entry point #header-search nel MainLayout` | `frontend/src/components/Layout/MainLayout.jsx` |
| 4 | `feat(topics): self-join del topic prima della publish (onboarding)` | `frontend/src/api/topicApi.js`, `frontend/src/components/Feed/CreatePost.jsx` |
| 5 | `test(media): upload su provider locale reale (fs + serving + persistenza)` | `backend/tests/mediaUpload.integration.test.js` |
| 6 | `test(e2e): matrice autorizzazioni A/B/C + realign commenti/ricerca/onboarding` | `e2e/authorization.spec.js`, `e2e/comments.spec.js`, `e2e/search.spec.js`, `e2e/posts.spec.js` |
| 7 | `test(comments): IDOR delete non-autore (403 + documento intatto)` | `backend/tests/comments.test.js` |
| 8 | `docs(qa): matrice funzionale §11/§13 e proposta di consolidamento` | `docs/qa/CORE_FUNCTIONAL_MATRIX.md` |

**Avvertenze prima del commit**:
- `TEST_REPORT_E2E.md` contiene **credenziali di test in chiaro** (§1/§8.2) → redigere o escludere dal versionamento.
- Nessun segreto di produzione è stato aggiunto; non esiste `.env` modificato in questo ciclo.
- Il residuo Cloudinary/sharp (§13.5) va **dichiarato**, non nascosto.

---

## 15. Ciclo chat/notifiche — esiti (2026-10-31)

Obiettivo: verificare la chat come esperienza reale tra due utenti e la consegna delle notifiche
collegate alle interazioni. **Crypto in standby**: nessun file crypto (`utils/crypto.js`, ratchet,
formati cifrati, chiavi) è stato toccato; nessun fallimento è risultato attribuibile alla crypto;
nessun messaggio in chiaro introdotto come fallback.

Ambiente: 3 browser context indipendenti (A/B/C), MongoDB e Redis **reali**, DB QA dedicato
`vybe_qa_<RUN_ID>`, dati sintetici (nessun dato personale reale), **nessun mock di Socket.IO**.

### 15.1 Chat — scenari (Task 1-6)

| # | Scenario | Esito | Evidenza |
|---|---|---|---|
| 1 | Apertura e creazione conversazione via UI | **PASS** | [e2e/chat-realtime.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/e2e/chat-realtime.spec.js) — `openConversationWith` su `/messages` (socket reale) |
| 2 | A→B: visibile al mittente; ricevuto da B senza refresh; persistenza dopo refresh di entrambi | **PASS** | idem |
| 3 | B→A (simmetrico) | **PASS** | idem |
| 4 | Ordine stabile; cronologia/paginazione senza salti/duplicati; invii rapidi concorrenti; doppio click/retry senza duplicazioni; vuoto/limiti di lunghezza; lettura/non letto; typing; presence | **PASS** | idem — **5/5** |
| 5 | Disconnessione/riconnessione: B offline mentre A invia; recupero cronologia al ritorno; assenza di listener duplicati | **PASS** | [e2e/chat-reconnect.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/e2e/chat-reconnect.spec.js) — 2 passed |
| 5b | Riavvio controllato del backend QA durante la sessione | **BLOCKED** (gap infra) | `test.fixme` r.134: il `webServer` è di proprietà del runner Playwright, non orchestratabile dall'interno del test |
| 6 | Isolamento: C non legge né entra; handshake Socket.IO senza credenziali rifiutato; logout scollega il socket; login con altro account non conserva eventi | **PASS** | [e2e/chat-isolation.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/e2e/chat-isolation.spec.js) — **4/4** |

Note di rigore: **non** è stata simulata alcuna conferma di consegna prima dell'ack reale (gli stati
derivano dal reale `sendMessage`/`messageRead`); **non** esiste replay socket dei messaggi persi
offline (il recupero avviene via REST, verificato in scenario 5); il rate limit socket e
l'autorizzazione peer restano attivi (`backend/tests/security.socket.test.js`).

### 15.2 Chat — difetti corretti

| Bug | File | Causa | Fix |
|---|---|---|---|
| Read receipt realtime C↔S non allineato (**D10**) | [Messages.jsx](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/pages/Messages.jsx), [messagesSlice.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/redux/messagesSlice.js) | il client usava nomi evento diversi da quelli del server | emissione/ascolto allineati a **`messageRead`** (server: [chat.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/socket/handlers/chat.js#L160), [message.service.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/services/message.service.js#L915)) |
| Falso positivo nel test handshake "senza credenziali" | [apiUser.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/e2e/helpers/apiUser.js) | `browser.newContext()` eredita lo `storageState` del progetto (cookie di TEST_USER) | `context.clearCookies()` prima di `addCookies`; assert cookie vuoti |

### 15.3 Notifiche — eventi realmente implementati (Task 7)

| Tipo | Chiamante reale | `ref` / `refModel` | Navigazione UI |
|---|---|---|---|
| `follow` | [user.service.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/services/user.service.js#L324) | seguace / `User` | `/profile/<sender>` |
| `like` | [post.interaction.controllers.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/controllers/post/post.interaction.controllers.js#L43) | post / `Post` | `/thread/<postId>` |
| `comment` | [comment.controllers.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/controllers/comment.controllers.js#L185) | post / `Post` | `/thread/<postId>` |
| `mention`, `message`, `reply` | **nessun chiamante (DEAD CODE)** | — | (raggiungibili solo per tipo) |

Per ciascuno degli eventi reali sono stati verificati: **persistenza, destinatario corretto,
aggiornamento realtime, badge, lettura e stato dopo refresh, assenza di duplicati, navigazione**
— [e2e/notifications.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/e2e/notifications.spec.js) **3/3 PASS**.

**Bug P1 corretto:** la notifica `comment` passava `ref = newComment._id` → il click apriva
`/thread/<commentId>` (thread inesistente). Ora `ref = post._id`, `refModel = 'Post'`.
Nota: nel payload realtime `newNotification` il `sender` è un ObjectId non popolato → la riga
mostra un'etichetta generica finché la lista non viene ricaricata via REST (il badge è corretto).

### 15.4 Percorso BullMQ/worker REALE — **REMEDIATED (verificato su Redis+Mongo reali)**

`jest.config.cjs` mappa `bullmq`/`ioredis` ai mock → dentro jest il percorso reale non è
esercitabile. L'ho quindi esercitato con **Redis reale (7.2.5) + Mongo reale + moduli reali**
(harness [qa-notification-queue-real-path.mjs](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/scripts/qa-notification-queue-real-path.mjs)),
eseguendo il worker come **processo separato** (`node scripts/notificationWorker.js`).

**Stato iniziale (SHA `4cc9deac`) — difetto aperto:**

| # | Scenario | Esito (pre-fix) | Evidenza |
|---|---|---|---|
| A | Redis attivo, **nessun worker** (topologia di `docker-compose.prod.yml`) | **FAIL** | `createNotification` accoda e ritorna `null`; `bull:notifications:wait=1`, `documents=0` → **evento non persistito** |
| B | **Worker standalone** avviato a mano | **FAIL** | il worker consuma (`active=1`) ma fallisce: `[NotificationWorker] job failed — Operation notifications.insertOne() buffering timed out after 10000ms` → `documents=0` |

**Causa (doppia, con evidenza statica + runtime):**
1. **Nessun worker viene avviato in produzione.** [index.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/index.js#L1) → [server.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/server.js#L74-L81) avvia i worker `python`/`brigading`/`cartel` ma **non** `queues/notificationWorker.js`; [docker-compose.prod.yml](file:///Users/ettore/Desktop/OFFICINA/VYBE/docker-compose.prod.yml) non aveva un servizio worker.
2. **Il worker standalone non aveva connessione MongoDB** ([scripts/notificationWorker.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/scripts/notificationWorker.js) importava solo il worker): `Notification.create` restava in buffer e andava in timeout.

**Remediation applicata — worker separato (nessun worker aggiuntivo nel processo API):**
- [scripts/notificationWorker.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/scripts/notificationWorker.js): bootstrap riscritto con ordine obbligatorio `.env` → `validateEnv` → **Mongo connect (con timeout)** → emitter Socket.IO + adapter Redis → **solo allora** consumo. Ogni fallimento nei passi 1–3 esce con `code 1` senza consumare job. SIGTERM/SIGINT → stop consumo + chiusura worker/emitter/Redis/Mongo entro `WORKER_SHUTDOWN_TIMEOUT_MS` (default 15 s, oltre → exit 1).
- [docker-compose.prod.yml](file:///Users/ettore/Desktop/OFFICINA/VYBE/docker-compose.prod.yml): nuovo servizio `notification-worker` (stessa immagine backend, `command: ["node","scripts/notificationWorker.js"]`), env condiviso via anchor `&backend-env` (con `REDIS_SOCKET_ADAPTER: "true"`), `depends_on` mongo+redis **healthy**, `restart: unless-stopped`, healthcheck dedicato al worker.
- [scripts/notificationWorkerHealth.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/scripts/notificationWorkerHealth.js): healthcheck basato su **heartbeat del worker** (freschezza + `mongoReady` + `redisReady`), non un ping all'API.
- **Consegna realtime cross-process**: l'emitter del worker pubblica sull'adapter Redis di Socket.IO; i client sono connessi al processo API. Verificato dal vivo (§15.9, caso C).
- **Deduplicazione idempotente**: chiave `dedupeKey = notification:<jobId>` ([notificationWorker.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/queues/notificationWorker.js)) + indice unico parziale su [notification.model.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/models/notification.model.js) + upsert `$setOnInsert` in [notificationHelper.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/utils/notificationHelper.js). **Nessuna garanzia exactly-once** dichiarata: la dedupeKey copre il re-delivery dello *stesso* job, non due interazioni distinte.

### 15.5 Errori temporanei di Redis/worker

| # | Caso | Esito | Evidenza |
|---|---|---|---|
| C | **Redis irraggiungibile** all'enqueue (porta chiusa) | **PASS** | `enqueueNotification` rifiuta → `createNotification` cattura → `persistAndEmitNotification` → `documents=1`: l'evento **non viene perso** (latenza ~40 s, limite noto §15.9) |
| D | **Worker assente** (Redis attivo) | **PASS (dopo fix)** | con il worker in `docker-compose.prod.yml` il job in `wait` viene consumato e persistito (§15.9 casi A→B) |

**Garanzie — nessuna invenzione:** la configurazione `attempts:3` + `backoff exponential 2000 ms`
([notificationQueue.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/queues/notificationQueue.js#L32-L40))
prevede fino a 3 tentativi prima di finire in `failed` (`removeOnComplete:100`, `removeOnFail:50`).
Non esistono garanzie **exactly-once**: il percorso non è transazionale. Con il worker avviato, un
job è ri-consegnabile (stall/retry) ma la persistenza è **idempotente** sulla dedupeKey.

### 15.6 File modificati / aggiunti in questo ciclo

| File | Natura |
|---|---|
| [e2e/chat-realtime.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/e2e/chat-realtime.spec.js) | nuovo — Task 1-4 (5 test) |
| [e2e/chat-reconnect.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/e2e/chat-reconnect.spec.js) | nuovo — Task 5 (2 attivi + 1 fixme infra) |
| [e2e/chat-isolation.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/e2e/chat-isolation.spec.js) | nuovo — Task 6 (4 test) |
| [e2e/notifications.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/e2e/notifications.spec.js) | riscritto — Task 7-8 (3 test) |
| [e2e/helpers/apiUser.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/e2e/helpers/apiUser.js) | `clearCookies` (isolamento context) |
| [backend/controllers/comment.controllers.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/controllers/comment.controllers.js) | fix P1 `ref` notifica comment |
| [frontend/src/pages/Messages.jsx](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/pages/Messages.jsx), [frontend/src/redux/messagesSlice.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/redux/messagesSlice.js) | fix D10 read receipt |
| [backend/scripts/qa-notification-queue-real-path.mjs](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/scripts/qa-notification-queue-real-path.mjs) | nuovo — harness percorso queue reale (A,B,D,E,F,G,H) |
| [backend/scripts/qa-notification-realtime-crossprocess.mjs](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/scripts/qa-notification-realtime-crossprocess.mjs) | nuovo — harness realtime cross-process (C) |
| [backend/scripts/notificationWorker.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/scripts/notificationWorker.js) | bootstrap standalone riscritto (Mongo prima del consumo, realtime adapter, shutdown) |
| [backend/scripts/notificationWorkerHealth.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/scripts/notificationWorkerHealth.js) | nuovo — healthcheck del worker (heartbeat + Mongo/Redis) |
| [backend/queues/notificationWorker.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/queues/notificationWorker.js) | passa `dedupeKey = notification:<jobId>` |
| [backend/utils/notificationHelper.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/utils/notificationHelper.js) | upsert idempotente su `dedupeKey` |
| [backend/models/notification.model.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/models/notification.model.js) | campo `dedupeKey` + indice unico parziale |
| [backend/socket/index.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/socket/index.js) | `initSocketEmitter`/`closeSocketEmitter` per il worker; auth socket fail-closed |
| [docker-compose.prod.yml](file:///Users/ettore/Desktop/OFFICINA/VYBE/docker-compose.prod.yml) | servizio `notification-worker` + env anchor |

### 15.7 Comandi ed esito

| Comando | Esito |
|---|---|
| `npx playwright test --project=core chat-realtime.spec.js` | **5 passed** |
| `npx playwright test --project=core chat-reconnect.spec.js` | **2 passed, 1 skipped** |
| `npx playwright test --project=core chat-isolation.spec.js` | **4 passed** |
| `npx playwright test --project=core notifications.spec.js` | **3 passed** |
| harness `QA_MODE=no-worker` (Redis reale, no worker) | **PASS** — `wait=1`, `documents=0`, `completed` delta 0 |
| harness `QA_MODE=with-worker` (worker standalone) | **PASS** — `documents=1`, `completed=1`, dedupeKey `notification:<id>` |
| harness `QA_MODE=dedupe` (re-delivery stesso job) | **PASS** — 1 documento |
| harness `QA_MODE=mongo-unreachable` | **PASS** — worker `exit 1`, `documents=0` |
| harness `QA_MODE=mongo-flap` (outage + recupero) | **PASS** — nessun falso completamento; retry → 1 documento |
| harness `QA_MODE=redis-down` (Redis non raggiungibile) | **PASS** — `documents=1` (fallback) |
| harness `qa-notification-realtime-crossprocess.mjs` (caso C) | **PASS** — follow/like/commento: documento + `newNotification` cross-process + badge |

### 15.8 Residui onesti (aperti)

- **Percorso BullMQ/worker**: **risolto e verificato** (§15.4/§15.9). Restano i **limiti di recupero/consegna** documentati in §15.9.
- **Riavvio backend QA** durante la sessione socket: gap infra (fixme, §15.1 5b).
- **`mention`/`message`/`reply`**: dead code (nessun chiamante).
- **Web push** non esercitato in questo ciclo (richiede permesso browser/PWA).
- **`ecosystem.config.cjs`**: non aggiornato con un'app worker (la topologia di riferimento è Docker Compose).

### 15.9 Remediation worker — test reali A–H (Redis 6380 + Mongo QA dedicati)

Redis **reale** (con password) e MongoDB **reale** (DB `vybe_qa_<RUN_ID>` e istanza flap dedicata per i casi di outage). Worker **sempre in processo separato**; nessun worker aggiunto nel processo API.

| Caso | Descrizione | Esito | Evidenza (Redis + Mongo reali) |
|---|---|---|---|
| A | Redis attivo, nessun worker | **PASS** | `wait=1`, `documents=0`, `completed` delta 0 (P0 riprodotto) |
| B | Avvio worker → job precedente consumato | **PASS** | `documents=1`, `completed`, `dedupeKey=notification:<jobId>` |
| C | Follow/like/commento → documento, badge, realtime | **PASS** | 3/3: documento persistito + `newNotification` al browser connesso all'**API** (worker in PID distinto) + `unread-count` 1→2→3 |
| D | Riavvio/re-delivery stesso job | **PASS** | re-inject dello stesso `jobId` → 1 documento; `persistAndEmitNotification` idempotente |
| E | Mongo indisponibile | **PASS** | avvio: worker `exit code 1`, `heartbeat=null`, `completed` delta 0; outage a runtime: `active=1`, `completed` delta 0 |
| F | Recupero Mongo → retry | **PASS** | `completed`, 1 documento, `dedupeKey` invariata |
| G | Redis indisponibile all'enqueue | **PASS** | fallback: `documents=1` (nessuna perdita). *Limite:* latenza ~40 s (attesa tentativi BullMQ) |
| H | Arresto controllato | **PASS** | SIGTERM → `exit code 0`; heartbeat `shuttingDown:true`; **nessun** worker/mongod/connessione residua |

**Topologia finale verificata:**
```
[API process]  HTTP + Socket.IO (adapter Redis)  ──┐
                                                    ├─ Redis (adapter pub/sub) ─► consegna ai browser
[notification-worker process]  BullMQ Worker ───────┘        ▲
        │                                                      │
        └─► MongoDB (persistenza notifica, idempotente su dedupeKey)
```

**Limiti di recupero/consegna (dichiarati, nessuna garanzia inventata):**
- **Persistenza at-least-once, non exactly-once**: idempotente sulla `dedupeKey`, che ora deriva dall'**identità stabile dell'evento applicativo** (`event:<eventId>:recipient:<receiverId>`, §15.10), non dal contatore BullMQ. Copre il re-delivery dello *stesso* evento; due interazioni distinte restano due notifiche.
- **Realtime: best-effort, NON at-least-once** (§15.10 controllo consegna): se il processo muore dopo la persistenza ma prima dell'emissione, il retry trova `alreadyPersisted` e **ritorna prima dell'emissione** → l'evento realtime non viene riprodotto. Lo stato resta recuperabile via REST (lista + badge).
- **Push: best-effort, NON at-least-once**: inviato solo se non ci sono socket attivi e solo per `follow`/`like`/`message`; non è ritentato.
- **Redis down all'enqueue**: il fallback diretto persiste, ma la chiamata resta in attesa dei tentativi BullMQ (~40 s) prima di degradare.
- **Redis down a runtime nel worker**: il consumo si interrompe; i job restano in `wait` e riprendono al riavvio del worker (durabilità BullMQ). Il realtime richiede Redis attivo per l'adapter.
- **Mongo down**: nessun job viene marcato completato senza persistenza; al recupero scattano i retry (`attempts:3`, backoff exponenziale).

### 15.10 Identità dell'evento (`eventId`) — deduplicazione stabile

**Problema:** la `dedupeKey` derivava dal contatore BullMQ (`notification:<jobId>`). Con Mongo popolato e coda **ricreata** (jobId che riparte da 1), un evento applicativo nuovo con lo stesso `jobId` verrebbe considerato "già persistito" → **notifica legittima soppressa** (falso negativo di deduplicazione).

**Fix:** l'identità è l'**evento applicativo**.
- [notificationHelper.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/utils/notificationHelper.js) — `createNotification(...)` genera `eventId = randomUUID()` **una sola volta prima dell'enqueue** e lo propaga identico a: payload BullMQ, fallback di persistenza diretta, dedupeKey. `persistAndEmitNotification({ ...eventId, jobId })` calcola `dedupeKey = event:<eventId>:recipient:<receiverId>` (il `recipient` nella chiave ⇒ un evento multi-destinatario non sopprime destinatari legittimi).
- [notificationWorker.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/queues/notificationWorker.js) — legge `eventId` dal payload del job e lo passa alla persistenza.
- **Compatibilità job legacy senza `eventId`**: NON scartati; mantengono l'identità job-scoped `notification:<jobId>` (una notifica per job). Nessuna migrazione/purge sui dati esistenti.

**Test aggiuntivi (harness `QA_MODE=event-identity`, Redis 6380 + Mongo QA reali):**

| Caso | Esito | Evidenza |
|---|---|---|
| A stesso eventId riconsegnato | **PASS** | `jobId=1`, `dopoPrima=1`, `dopoReDelivery=1` |
| B due cicli di vita coda, Mongo PRESERVATO | **PASS** | `jobId ciclo1=1 ciclo2=1`, `key1=1 key2=1 tot=2` (con identità job-scoped sarebbero collassati in 1) |
| C stesso evento, destinatari diversi | **PASS** | `recipientB=1 recipientC=1` |
| D elaborazione concorrente stesso evento | **PASS** | `documents=1` (vincolo unico + upsert) |
| E retry/fallback stesso eventId | **PASS** | `documents=1` |
| Indice `dedupeKey_unique` nel DB QA | **PASS** | `{"key":{"dedupeKey":1},"unique":true,"partialFilterExpression":{"dedupeKey":{"$type":"string"}}}` |

**Controllo consegna (caso morte post-persist):** `documents=1`, `stessoId=true` al retry; `replayedEvents=0` (nessun replay realtime); lista REST `containsLost=true`; badge coerente.

**Indice unico parziale nel DB di rilascio:** in QA è stato verificato **nel catalogo reale** (`getIndexes`), non solo nella dichiarazione Mongoose; l'enforcement è provato dal caso D. In rilascio l'indice è creato da **Mongoose `autoIndex`** (default `true`; [server.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/server.js#L31-L34) connette senza disabilitarlo) al primo uso del modello `Notification`. Se in futuro `autoIndex` venisse disabilitato, va creato esplicitamente:
```
db.notifications.createIndex(
  { dedupeKey: 1 },
  { unique: true, name: 'dedupeKey_unique',
    partialFilterExpression: { dedupeKey: { $type: 'string' } } }
)
```

**Nota (nessun contratto di idempotenza a livello HTTP):** due richieste HTTP ripetute della stessa interazione (es. doppio tap su "like") generano eventi applicativi distinti se il chiamante non li ritiene la stessa operazione; non è dichiarata deduplicazione delle richieste HTTP ripetute.

---

## 16. Proposta di commit — ciclo chat/notifiche

Branch proposta (da creare **solo dopo via libera**): `qa/chat-notifiche`.
**Nessun** `git push`, **nessun** deploy, **nessuna** modifica crypto.

### 16.1 Commit atomici proposti

| # | Messaggio proposto | File principali |
|---|---|---|
| 1 | `fix(notifications): la notifica comment punta al post (thread), non al commento` | `backend/controllers/comment.controllers.js` |
| 2 | `fix(chat): allinea i nomi evento del read receipt a messageRead` | `frontend/src/pages/Messages.jsx`, `frontend/src/redux/messagesSlice.js` |
| 3 | `test(e2e): chat realtime/reconnect/isolamento e notifiche realtime con context A/B/C` | `e2e/chat-realtime.spec.js`, `e2e/chat-reconnect.spec.js`, `e2e/chat-isolation.spec.js`, `e2e/notifications.spec.js`, `e2e/helpers/apiUser.js` |
| 4 | `test(queue): harness percorso reale BullMQ/worker su Redis+Mongo reali` | `backend/scripts/qa-notification-queue-real-path.mjs`, `backend/scripts/qa-notification-realtime-crossprocess.mjs` |
| 5 | `fix(worker): bootstrap standalone del worker notifiche (Mongo prima del consumo, realtime, shutdown)` | `backend/scripts/notificationWorker.js`, `backend/scripts/notificationWorkerHealth.js` |
| 6 | `fix(notifications): deduplicazione idempotente delle notifiche per identità evento` | `backend/models/notification.model.js`, `backend/utils/notificationHelper.js`, `backend/queues/notificationWorker.js` |
| 7 | `feat(realtime): emitter Socket.IO per worker in processo separato (adapter Redis)` | `backend/socket/index.js` |
| 8 | `chore(deploy): servizio notification-worker nel compose di produzione` | `docker-compose.prod.yml` |
| 9 | `docs(qa): §15/§16 chat e notifiche + remediation worker BullMQ` | `docs/qa/CORE_FUNCTIONAL_MATRIX.md` |

### 16.2 Remediation del difetto §15.4 — **APPLICATA (Opzione B: worker separato)**

Applicata la scelta di implementazione richiesta: **worker separato**, riusando l'implementazione
esistente, **senza** avviare un worker aggiuntivo nel processo API.

- [scripts/notificationWorker.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/backend/scripts/notificationWorker.js): bootstrap con ordine `.env` → `validateEnv` → `mongoose.connect` (timeout esplicito) → `initSocketEmitter` (adapter Redis richiesto) → **solo allora** consumo BullMQ; exit code non-zero su qualunque fallimento; SIGTERM/SIGINT con timeout documentato.
- [docker-compose.prod.yml](file:///Users/ettore/Desktop/OFFICINA/VYBE/docker-compose.prod.yml): servizio `notification-worker` (immagine backend, comando dedicato, rete interna, `depends_on` healthy, `restart: unless-stopped`, healthcheck via heartbeat).
- Test di regressione: harness `QA_MODE=with-worker` → **PASS** (prima `FAIL`). Vedi §15.9 per l'esito A–H.

Nessun `git push`, nessun deploy, nessuna modifica crypto/chiavi/ratchet/formato messaggi.

---

## 17. Ciclo core browser readiness — esiti (2026-11-01)

Obiettivo: **chiudere il test media fallito** e rendere **riproducibile** il collaudo browser dei
flussi fondamentali, **senza rifare** il lavoro notifiche. Baseline (detached HEAD, intenzionale):
`bf844a92e8cdc9c384978a19d0b384f0f790f46f`. Branch di lavoro: `qa/core-browser-readiness`.

Vincoli rispettati: nessun `git push`/merge/deploy; **crypto DEFERRED** (nessuna modifica a
crypto/chiavi/ratchet/formato messaggi); nessuna asserzione indebolita; **nessun nuovo skip/fixme**;
nessun `--force`/`--legacy-peer-deps`/bypass hook; nessuna cancellazione di dati, volumi o container.

### 17.1 Test media fallito — causa e chiusura (Sotto-task 2)

Test interessato: `backend/tests/posts.test.js` → `should create a new post with media (mocked Cloudinary)`.

**Causa (non è un difetto di prodotto).** [media.service.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/services/media.service.js#L17-L34)
risolve il provider a **runtime** in `ensureProvider()`:

```js
function isCloudinaryConfigured() {
  if (String(process.env.CLOUDINARY_URL || '').trim()) return true;
  const cn = String(process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const ak = String(process.env.CLOUDINARY_API_KEY || '').trim();
  const as = String(process.env.CLOUDINARY_API_SECRET || '').trim();
  return Boolean(cn && ak && as);
}
function ensureProvider() {
  if (isCloudinaryConfigured()) { cloudinary.config({ secure: true }); return { provider: 'cloudinary' }; }
  if (process.env.NODE_ENV === 'production') throw new Error('CLOUDINARY_NOT_CONFIGURED');
  return { provider: 'local' };
}
```

In jest (`NODE_ENV=test`) **senza** env Cloudinary il ramo effettivo è **`local`**, mentre il test
asseriva l'URL Cloudinary → asserzione rossa *pur con upload riuscito*. Il difetto era nel test
(ramo non dichiarato), non nel codice di prodotto.

**Chiusura — contratto A/B esplicito.** In [posts.test.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/tests/posts.test.js)
il caso dichiara il proprio ramo: credenziali **sintetiche** (nessun segreto reale) impostate *prima*
della richiesta, `cloudinary.uploader.upload_stream` **mockato** (nessuna rete), ripristino delle env
in `finally`. Asserzioni: `201`, `mediaUrl` Cloudinary, `mediaPublicId`, `mediaType`,
`uploadSpy` chiamato **1** volta, `mock.calls[0][0]` ⊇ `{ folder: 'vybe/posts' }`.

```js
process.env.CLOUDINARY_CLOUD_NAME = 'vybe-synthetic-qa';
process.env.CLOUDINARY_API_KEY = '000000000000000';
process.env.CLOUDINARY_API_SECRET = 'synthetic-not-a-real-secret';
delete process.env.CLOUDINARY_URL;
// … richiesta … expect(res.statusCode).toBe(201); expect(uploadSpy).toHaveBeenCalledTimes(1);
// finally: ripristino delle 4 variabili (delete se erano undefined)
```

**Contratto dei due rami di storage (dichiarato, nessuna copertura inventata):**

| Ramo | Provider risolto | Dove è esercitato | Rete esterna |
|---|---|---|---|
| A — Cloudinary | `provider='cloudinary'` | `tests/posts.test.js` (`upload_stream` **mockato**) | **nessuna** |
| B — Locale (fs) | `provider='local'` (default senza env Cloudinary, non-production) | fallback di codice in `media.service.js` | **nessuna** |

**Esito:** `PASS tests/posts.test.js` nella suite completa (log `backend-suite-final.log`).

### 17.2 Profilo E2E isolato riproducibile (Sotto-task 3 + 4)

- Alla **root**: `npm ci` → **EXIT 0**, `package-lock.json` **non modificato**; runner
  `@playwright/test` **1.59.0**.
- File aggiunti (non versionati nel baseline): [playwright.qa.config.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/playwright.qa.config.js),
  [e2e/qa-global-setup.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/e2e/qa-global-setup.js).

| Decisione | Valore | Motivo |
|---|---|---|
| Avvio database | **nessuno** | la config di default avvia `mongod --fork` su 27017 e usa il DB `vybe`: non ammesso |
| Porte | regression `5011/5183`, prodlike `5012/5184` | esplicite e diverse dai default; nessun riuso di processi stale (`reuseExistingServer:false`) |
| Profilo `regression` | `NODE_ENV=test` + `TOPIC_ACCESS_TEST_BYPASS=true` | regressione funzionale; bypass **dichiarato** |
| Profilo `prodlike` | `NODE_ENV=development` | **è un profilo `development`** con alcune protezioni di produzione **dichiarate** (anti-bot, topic access, moderazione attivi) e **una deroga esplicita al rate limit**. **Non** è equivalenza completa alla produzione: `NODE_ENV` resta `development`, rate limit derogato. |
| DB | uno per profilo (`QA_E2E_MONGO_URI_REGRESSION` / `_PRODLIKE`) | isolamento dei dati |
| Segreti | ereditati da `process.env`, mai nella command-line dei `webServer` | non compaiono nei log/report |
| storageState | **uno per profilo**, in `/tmp/vybe-qa-<RUN_ID>/e2e-state/` | fuori dal repo, **mai versionato** |

**Deroga dichiarata (unica):** `DISABLE_RATE_LIMIT=true` **solo** nel profilo `prodlike`.
L'harness gira interamente da `127.0.0.1` e saturerebbe il budget 20 req/15 min pensato per client
distinti ([rateLimiter.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/middlewares/rateLimiter.js#L38-L48)).
Il flag **non** tocca accesso, autorizzazione, anti-bot o moderazione; il limiter resta coperto dai
test backend dedicati.

**`prodlike` = profilo `development`, non produzione.** Il nome indica l'intento (protezioni
dichiarate attive), non l'equivalenza: `NODE_ENV=development`, rate limit derogato, provider email di
default. Ciò che resta fuori dal profilo è **esplicitamente non collaudato** da questa matrice.

**Bootstrap dello storageState** ([qa-global-setup.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/e2e/qa-global-setup.js)):
percorso **reale** signup idempotente + signin via API sull'origine frontend (che proxa `/api/v1`),
context API **anonimo** in partenza, email su dominio riservato `.local` (RFC 6761). Nessuna sessione
reale e nessun segreto scritto nel repository.

### 17.3 Matrice browser (Sotto-task 5) — esito reale

Comando: `npx playwright test --config=playwright.qa.config.js` con la configurazione QA esterna.
**Esito complessivo: 37 passed / 0 failed / 10 skipped (2.5m)**, su due profili (`regression` + `prodlike`).

**Test unici vs esecuzioni (distinzione esplicita).** Lo stesso corpo di spec è eseguito **due volte**
(una per profilo): il numero di **esecuzioni** raddoppia rispetto ai **test case distinti**. Non
confondere i **5 `test.fixme` sorgente** (§5) con le **10 esecuzioni saltate** (5 × 2 profili).

| Profilo | Esecuzioni | Passed | Skipped | Test unici |
|---|---|---|---|---|
| `regression` (`NODE_ENV=test`) | 23 | 18 | 5 | 23 |
| `prodlike` (`NODE_ENV=development`) | 24 | 19 | 5 | 24 |
| **Totale esecuzioni** | **47** | **37** | **10** | — |
| **Test case distinti** | — | — | — | **24** |

> Nota: `signup-antibot.spec.js` (1 test) gira **solo** nel profilo `prodlike` (escluso da `regression`
> via `testIgnore`): per questo `prodlike` ha 24 esecuzioni e `regression` 23, ma i test case distinti
> restano **24**.

| Spec | Tipo di esercizio | Preparazione dati | Test | Esito |
|---|---|---|---|---|
| `auth.spec.js` | **UI reale** (form registrazione/login) | signup via UI; sessione `Logged-in` via API dedicata | 5 × 2 | **10 PASS** |
| `signup-antibot.spec.js` | **UI reale** (form) | — | 1 × 1 (solo `prodlike`) | **1 PASS** |
| `logout.spec.js` | **UI reale** (BottomNav) | sessione usa-e-getta iniettata via API | 1 × 2 | **2 PASS** |
| `messages.spec.js` | **UI reale** (2 browser context) | utenti creati via API | 1 × 2 | **2 PASS** |
| `notifications.spec.js` | **UI reale** (badge + lista) | follow via API (fixture) + attesa asincrona del worker | 1 × 2 | **2 PASS** |
| `posts.spec.js` | **UI reale** (crea testo, upload immagine, like) | post via UI; onboarding topic reale | 4 × 2 | **6 PASS / 2 skipped** |
| `profile.spec.js` | **UI reale** (profilo, modifica bio) | post creato via API (fixture) + onboarding reale | 2 × 2 | **4 PASS** |
| `visibility.spec.js` | **API** (feed di A e B) | 2 utenti via API + onboarding reale dell'autore | 1 × 2 | **2 PASS** |
| `offline.spec.js` | **UI reale** (pagina pubblica) | — | 2 × 2 | **4 PASS** |
| `designPreview.spec.js` | **UI reale** (pagina pubblica) | — | 2 × 2 | **4 PASS** |
| `comments.spec.js` | UI — **`test.fixme`** | — | 2 × 2 | **4 skipped** |
| `search.spec.js` | UI — **`test.fixme`** | — | 2 × 2 | **4 skipped** |

**Fixme residui (5 test distinti × 2 profili = 10 skipped; tutti preesistenti al baseline, nessuno aggiunto):**

| Spec | Tipo | Motivo |
|---|---|---|
| `posts.spec.js` — "Elimina post → scompare dal feed" | `TODO(e2e-gap)` | `deletePost` è **admin-only**: l'azione non è esposta nel prodotto |
| `comments.spec.js` — aggiungi/elimina commento | `TODO(e2e-drift)` | la home renderizza `PostCard` (`<textarea>` + button "Invia"), i test usano `input[type=text]` + `submit` |
| `search.spec.js` — ricerca / empty | `TODO(e2e-gap)` | `#header-search` non è montato in nessun layout: nessun entry point di ricerca |

**`prodlike` — comportamento atteso e non mascherato:** la guardia anti-bot di signup
(`SIGNUP_MIN_FILL_MS = 2500`) è **attiva**; i test attendono oltre la soglia invece di disattivarla.
Il flusso di conferma email in `prodlike` usa il provider di default, che in QA **fallisce in modo
gestito** (`confirmation email failed outside production`) e **non** è oggetto di asserzione (§17.6).

### 17.4 Latenza HTTP in scenario Redis-down (Sotto-task 6)

Script: [scripts/qa-latency-http-redisdown.mjs](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/scripts/qa-latency-http-redisdown.mjs)
(misura **separatamente** la latenza HTTP e il tempo di persistenza della notifica).

| Fase | Backend | Redis | `follow` | `like` | `comment` |
|---|---|---|---|---|---|
| **UP** | 5011, coda isolata | reale, raggiungibile | 200 — `httpMs=27`, persist 16 ms | 200 — `httpMs=65`, persist 17 ms | 201 — `httpMs=98`, persist 16 ms |
| **DOWN** | 5012 → `REDIS_PORT=50999` (irraggiungibile) | non raggiungibile | **200 — `httpMs=26`**, persist 21 ms (fallback diretto) | **ERR — timeout 12003 ms** | **ERR — timeout 12001 ms** |
| **RESTORE** | 5012, Redis reale | ripristinato | 200 — `httpMs=29`, persist 16 ms | 200 — `httpMs=67`, persist 14 ms | 201 — `httpMs=85`, persist 15 ms |

**Causa radice (verificata sui log, non dedotta):** con Redis **giù**, i client `node-redis` di
[config/redis.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/config/redis.js) hanno
la **offline-queue attiva** e **4 punti di chiamata non hanno la guardia `isReady`**, quindi la
richiesta HTTP resta appesa:

| Punto di chiamata | Effetto |
|---|---|
| [contentModerator.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/middlewares/contentModerator.js#L32-L39) (`redis.get`) | hang su `like` |
| [utils/cache.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/utils/cache.js#L3-L10) (`redisClient.get`) | hang |
| [feedCache.service.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/services/feedCache.service.js) `invalidateUserFeed` (`scanIterator`) | hang su `posts/create` |
| [engagementScore.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/services/engagementScore.js#L193-L200) `updateInteractionHistory` (`incr`) | hang su `like`/`comment` |

Il `follow`, invece, risponde comunque: usa solo `cache.del` (fail-silent) e `createNotification`
**fire-and-forget** → il fallback di persistenza diretta copre la notifica.
In `DOWN` la creazione di un **nuovo** post è stata osservata in timeout (~30 s,
`invalidateUserFeed`); per isolare `follow`/`like`/`comment` la fixture post è stata riusata
(`LATENCY_POST_ID`). Nessuna modifica al codice di prodotto è stata introdotta per questa misura.

### 17.5 Comandi eseguiti ed esito

| Comando | Esito |
|---|---|
| `npm ci` (root) | **EXIT 0**; `package-lock.json` invariato |
| `backend` jest (suite completa, run riportata) | **FAIL** — `Test Suites: 1 failed, 118 passed, 119 total`; `Tests: 1 failed, 1 skipped, 646 passed, 648 total` (1032 s) |
| `backend` jest `tests/posts.test.js` | **PASS** (test media chiuso; riga di log `PASS tests/posts.test.js`) |
| `npx playwright test --config=playwright.qa.config.js` | **37 passed / 0 failed / 10 skipped** |
| `node scripts/qa-latency-http-redisdown.mjs` (UP / DOWN / RESTORE) | vedi §17.4 |

**Suite backend: FAIL nella run riportata.** L'unico fallimento è `tests/discover.test.js` →
`Discover Users Endpoint › should return users sorted by popularity…` → `Parse Error: Expected HTTP/, RTSP/ or ICE/`.

**`discover.test.js` — flakiness sospetta, NON dichiarata PASS.** L'errore è un `Parse Error` del
parser HTTP su una risposta malformata/troncata, coerente con un **flake di rete/socket** e non con
un'asserzione di prodotto. **Tuttavia non è documentato con prove** (nessun `--repeat-each`, nessun
log di retry, nessuna riproduzione isolata del singolo file): allo stato attuale è **flakiness
sospetta e non riprodotta**, **non** "preesistente = verde". Non lo si classifica PASS per sola
anteriorità. Va riprodotto in isolamento (`npx jest tests/discover.test.js --runInBand`) per decidere
tra flake e difetto; nel frattempo la suite resta **FAIL**.

### 17.6 Blocchi, deroga dichiarata e residui onesti

- **BLOCKED — conferma email sul candidato (in questo ciclo).** In questo ambiente **non è disponibile**
  un mail catcher: MailDev assente (porte `1025`/`1080` libere, nessun binario nel `PATH`) e il pull
  dell'immagine alternativa (`axllent/mailpit`) è fallito per **rete assente**. Lo `storageState` usa
  registrazione+login **reali** (non stati artefatti), quindi nessuno scenario §17.3 dipende dalla
  conferma email; **ma la verifica della conferma email via mail catcher è BLOCKED** e **non**
  collaudata su `bf844a9` in questo ciclo.
- **Docker stack completo: NOT VERIFIED** — non avviato in questo ciclo; nessuna verifica di
  integrazione end-to-end dei container.
- **Crypto: DEFERRED** — nessuna modifica e nessun audit crypto in questo ciclo; perimetro escluso.
- **Drift documentale rilevato (baseline vs documento).** Artefatti citati in §5/§13/§15 **non
  esistono** in questo checkout né in alcun commit (`git log --all`): `e2e/authorization.spec.js`,
  `e2e/chat-realtime.spec.js`, `e2e/chat-reconnect.spec.js`, `e2e/chat-isolation.spec.js`,
  `backend/tests/mediaUpload.integration.test.js`, `frontend/src/redux/store.switch-user.test.js`,
  `frontend/src/redux/userSlice.bootstrap.test.js`. Sono presenti **solo nel working tree non
  versionato** del repo principale `/Users/ettore/Desktop/OFFICINA/VYBE`. Di conseguenza: (a) le
  sezioni §13.x e i conteggi "bonifica fixme" di §5 **non sono riproducibili** da `bf844a9` (marcate
  come tali in §5); (b) gli harness notifiche di §15.4/§15.9 **sono** presenti e riproducibili
  (verificati in FASE 2). Il registro §5 è stato **riallineato** al codice effettivo: **5 `test.fixme`
  E2E** (posts ×1, comments ×2, search ×2) **+ 1 `it.skip` backend**.
- **Redis down — difetto funzionale aperto.** La latenza HTTP di `like`/`comment` **non è degradata
  ma bloccata** (§17.4): 4 call-site `node-redis` senza guardia `isReady`. Punto aperto di prodotto,
  da trattare fuori dal perimetro QA.

### 17.7 Verdetto

- **BASE FUNZIONALE COMPLESSIVA: INCOMPLETE** — perimetro *core browser readiness*: test media chiuso
  con contratto esplicito (**PASS**); matrice browser **37 passed / 0 failed / 10 skipped** su due
  profili operativi contro servizi QA reali (**PASS**); latenza HTTP misurata nelle tre fasi
  (UP/DOWN/RESTORE). **Non sufficiente per il PASS complessivo**: (1) **suite backend FAIL** nella run
  riportata (`discover.test.js`, flakiness **sospetta e non documentata con prove**, non classificata
  PASS per anteriorità); (2) **Redis-down = difetto funzionale aperto** (hang su `like`/`comment`);
  (3) **conferma email BLOCKED** sul candidato in questo ciclo; (4) **5 `fixme` preesistenti**
  (gap/drift di prodotto, non indeboliti) e **1 `it.skip` backend**; (5) parti di §5/§13/§15
  **dipendono dai WIP del repo principale** e **non sono riproducibili** da `bf844a9`.
- **RILASCIO PUBBLICO: NO-GO** — Docker stack completo **NOT VERIFIED**, **crypto DEFERRED**, mail
  catcher **BLOCKED**, suite backend **FAIL** (`discover.test.js`), difetto Redis-down **aperto**,
  drift documentale §5/§13.

**Nessuna dichiarazione di GO.**

---

## 18. Consolidamento locale — gruppi di commit (A/B/C)

Branch: **`qa/core-browser-readiness`** (già esistente e attivo, da `bf844a9`).
**Nessun** `git push`, **nessun** merge/deploy, **nessuna** modifica crypto. Hook Husky **attivi**,
**nessun** `--no-verify`. Consolidamento **locale** in **3 gruppi coerenti**:

| Gruppo | Messaggio proposto | File (esatti) |
|---|---|---|
| **A** | `test(media): dichiara il ramo Cloudinary nel test upload post (credenziali sintetiche, upload_stream mockato)` | `backend/tests/posts.test.js` |
| **B** | `test(e2e): profilo E2E isolato, bootstrap storageState e adeguamento degli spec` | `playwright.qa.config.js`, `e2e/qa-global-setup.js`, `e2e/helpers/apiUser.js`, `e2e/auth.spec.js`, `e2e/logout.spec.js`, `e2e/notifications.spec.js`, `e2e/posts.spec.js`, `e2e/profile.spec.js`, `e2e/visibility.spec.js` |
| **C** | `test(qa): misura di latenza HTTP in scenario Redis-down; docs §17/§18` | `scripts/qa-latency-http-redisdown.mjs`, `docs/qa/CORE_FUNCTIONAL_MATRIX.md` |

Totale: **12 file** (9 modificati + 3 nuovi). Nessun file di configurazione o segreto versionato;
nessun `storageState` nel repo; nessuna modifica al codice di prodotto in questo ciclo.

---

## 19. Ciclo degradazione Redis HTTP (`fix/redis-http-degradation`) — esiti (2026-11-02)

> **Sezione nuova.** Non modifica retroattivamente §17/§18: quelle restano le prove sul candidato
> precedente (`bf844a9`). Qui si documenta il **candidato attuale**, che estende il perimetro con la
> mitigazione delle richieste HTTP appese quando Redis non risponde. Le prove §17 restano valide
> solo per `bf844a9` e **non** vengono attribuite al candidato attuale.

### 19.1 Stato di partenza (FASE 1 — pre-flight)

| Voce | Valore |
|---|---|
| Directory | `/Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9` |
| Branch | `fix/redis-http-degradation` |
| HEAD / **SHA di partenza** | `8fdfc8bcbe57269190ac8954986a03e3f7ebecac` (= base attesa) |
| Working tree | **16 file modificati + 1 nuovo** (untracked), **nessuno staged** |
| Risorse QA | container `vybe-qa-…-redis` (127.0.0.1:50917), `vybe-qa-…-mongo` (127.0.0.1:50916); DB `vybe_qa_20261101T203533Z-5e09e1`; config esterna `/tmp/vybe-qa-…/qa.env` |

Lo stato **coincide** con quello dichiarato nel task: nessuna divergenza rilevata.
Le risorse con `DEL`/`SCAN`/`deleteMany` usate in questo ciclo operano solo su namespace QA dedicati
(`bull:notifications:*` sulla Redis QA, `Notification.deleteMany` su DB QA); nessuna risorsa condivisa.

### 19.2 File modificati / aggiunti

| File | Ruolo |
|---|---|
| [backend/config/redis.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/config/redis.js) | primitiva `execRedis`/`getOrThrow`, attese limitate, limite coda comandi |
| [backend/middlewares/isAuth.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/middlewares/isAuth.js) | revoca fail-closed → **503** |
| [backend/middlewares/checkTokenRevocation.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/middlewares/checkTokenRevocation.js) | revoca fail-closed → **503** |
| [backend/services/tokenBlacklist.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/services/tokenBlacklist.js) | `isRevoked` via `getOrThrow`; revoca non verificata ≠ successo |
| [backend/middlewares/contentModerator.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/middlewares/contentModerator.js) | modcache fail-open → rivalutazione autorevole |
| [backend/middlewares/rateLimiter.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/middlewares/rateLimiter.js) | `sendCommand` con attesa limitata; store memory se non pronto |
| [backend/utils/cache.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/utils/cache.js) | invalidazione a budget + normalizzazione batch `scanIterator` |
| [backend/services/feedCache.service.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/services/feedCache.service.js) | invalidazione feed a budget + normalizzazione batch |
| [backend/services/engagementScore.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/services/engagementScore.js) | contatore differibile; **dichiarazione onesta** del difetto aperto |
| [backend/utils/cacheHelpers.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/utils/cacheHelpers.js) | helper cache via `execRedis` |
| [backend/controllers/search.controller.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/controllers/search.controller.js) | ricerca con attesa limitata |
| [backend/services/shadowScore.service.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/services/shadowScore.service.js) | letture via `execRedis` |
| [backend/tests/middlewares/isAuth.unit.test.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/tests/middlewares/isAuth.unit.test.js) | unit auth fail-closed |
| [backend/tests/socket/adapter.test.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/tests/socket/adapter.test.js) | adapter Redis |
| [backend/tests/socket.redis.adapter.test.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/tests/socket.redis.adapter.test.js) | adapter Redis |
| [scripts/qa-latency-http-redisdown.mjs](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/scripts/qa-latency-http-redisdown.mjs) | harness HTTP UP/DOWN/RESTORE |
| **nuovo** [backend/tests/redis.degradation.test.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/tests/redis.degradation.test.js) | 24 regressioni di degradazione |

### 19.3 Primitiva `execRedis` — semantica dichiarata (FASE 2)

`execRedis(operation, { timeoutMs, label })` ritorna `{ ok:true, value }` oppure
`{ ok:false, reason }` con `reason ∈ 'not-ready' | 'timeout' | 'error'`.

| Requisito | Esito | Evidenza |
|---|---|---|
| A. Completamento | `{ ok:true, value }` | test mirati |
| B. Client non pronto | **non invoca `op`**, `{ ok:false, reason:'not-ready' }` | test mirati |
| C. Rigetto | `{ ok:false, reason:'error' }` | test mirati |
| D. Timeout | `{ ok:false, reason:'timeout' }` entro il budget | test mirati |
| E. Rigetto tardivo | nessun `unhandledRejection` | `pending.catch(() => {})` collegato **subito** |
| F. Completamento prima del timeout | timer cancellato in `finally` | `clearTimeout(timer)` |
| G. Throw sincrono in `op` | catturato, nessun crash | `try { pending = Promise.resolve(operation(client)) } catch` |
| H. Firma invariata | consumatori non rotti | suite verde (19.8) |

**Precisazione sui limiti (nessuna falsa garanzia):**
- `Promise.race` con timeout limita **solo l'attesa del chiamante**: **NON** annulla e **NON** cancella
  il comando. node-redis non espone un annullamento del comando.
- `pending.catch(() => {})` evita l'`unhandledRejection` quando il comando termina **dopo** il timeout:
  **NON** interrompe e **NON** cancella l'operazione già inviata.
- Il controllo `client.isReady` è **best-effort PRIMA** dell'invio: **non** elimina la race tra il
  controllo e l'invio (la connessione può cadere subito dopo).
- **Esito incerto**: dopo un timeout il comando può essere (a) mai inviato, (b) inviato e non applicato,
  (c) applicato con esito perso. Provato su Redis reale: con il comando in volo, il timeout è scattato
  ma **la scrittura è stata applicata dopo** (`effettoApplicatoDopoTimeout=true`). Il chiamante non
  deduce quindi né successo né fallimento e **non** ritenta automaticamente operazioni non idempotenti.

### 19.4 Comandi pendenti e offline queue (FASE 3) — per client

| Client | Offline queue | Timeout | Dopo il timeout | Limite lavoro pendente | Rischio residuo |
|---|---|---|---|---|---|
| **Cache** (client condiviso `config/redis.js`) | **attiva** (default node-redis) | 500 ms (op) / 1500 ms (scan) | comando non annullato — esito incerto | `commandsQueueMaxLength` = `max(100, …)` (default 1000) → oltre soglia `Error('The queue is full')` | comandi già in volo possono applicarsi dopo il timeout |
| **Sicurezza/revoca** (stesso client condiviso, via `getOrThrow`) | attiva | 500 ms | fail-**closed** → 503, mai autorizzazione implicita | idem | nessuno sconfinamento: "non verificabile" non diventa mai "consentito" |
| **Producer BullMQ** ([notificationQueue.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/queues/notificationQueue.js)) | **`enableOfflineQueue:false`** + `lazyConnect:true` | — | enqueue rifiutata durante outage → fallback persistenza diretta | nessuna accodatura offline | nessuno (l'evento non viene perso) |
| **Worker BullMQ** ([notificationWorker.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/queues/notificationWorker.js)) | policy BullMQ (non modificata) | — | job in `wait`, riprendono al riavvio | durabilità BullMQ | policy reconnection **non alterata** |
| **Adapter pub/sub Socket.IO** ([socket/index.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/socket/index.js)) | client dedicati | — | `reconnectStrategy:false` | — | **non modificato** in questo ciclo |

Versioni reali: `redis` **5.11.0** / `@redis/client` 5.11.0 (verificate in `package-lock.json`).

**Prove su Redis reale (probe FASE 3):**
1. `isReady = true`.
2. `set/get/incr` = `{set:{ok:true,value:"OK"},get:{ok:true,value:"v"},incr:{ok:true,value:1}}`.
3. Invalidazione su prefisso QA dedicato = `{p1:0, p2:0, otherIntact:1}` (chiavi estranee intatte).
4. **Esito incerto**: `{outcome:{ok:false,reason:"timeout"}, effettoApplicatoDopoTimeout:true}`
   → il timeout **non** cancella il comando; la scrittura è stata applicata **dopo**.
5. **Limite dei pendenti** (coda max=20, 30 comandi inviati a connessione caduta):
   `{settled:12, pending:18, rejected:12, messaggio:"The queue is full"}`
   → limite **esplicito**: nessun accumulo illimitato; i comandi in eccesso sono **rigettati**, non accodati.

### 19.5 Policy funzionali e sicurezza (FASE 4)

| Punto | Policy | Verifica |
|---|---|---|
| Auth e revoca | Redis non verificabile → **503**; nessuna autorizzazione implicita; revoca **non registrata** → **non** si dichiara successo | codice + unit test `isAuth.unit.test.js` + HTTP DOWN |
| Cache moderazione | cache indisponibile → rivalutazione tramite **percorso autorevole**; moderazione **non** saltata | `contentModerator.js` + test degradazione |
| Moderazione strict | servizio obbligatorio indisponibile → comportamento **strict** previsto; nessun fail-open aggiunto per far passare i test | test degradazione |
| Cache feed e ricerca | cache indisponibile → **fallback alla fonte autorevole**; nessun cambio silenzioso di visibilità/permessi | `feedCache` / `search` |
| Invalidazione | dati potenzialmente **stale fino al TTL** (vedi 19.10); blocchi/visibilità/autorizzazioni **non** dipendono dalla sola cache stale | review + test |
| Engagement | **nessuna** dichiarazione di "storia Mongo già scritta" (vedi 19.11) | commento corretto in `engagementScore.js` |

### 19.6 Rate limiter a runtime (FASE 5)

Backend QA su `:5012` con limiti **attivi** (nessun warning `DISABLE_RATE_LIMIT`). Limiter testato:
`POST /api/v1/auth/signin`. Limite **effettivo osservato = 5** (la rotta è raggiunta da `signinLimiter`
sia in `app.js` sia in `auth.routes.js` → doppio limiter: **pre-esistente**, non introdotto qui).

| Fase | Richieste | Esito | Mediana / max | Errori HTTP |
|---|---|---|---|---|
| **UP** (Redis su) | 14 | 5×400, poi **9×429** dal #6 | 7 ms / 83 ms | 0 |
| **OUTAGE** (Redis fermato) | 12 | **12×429** | 4 ms / 19 ms | 0 |
| **RESTORE** (Redis riavviato) | 6 | **6×429** | 5 ms / 21 ms | 0 |
| **Post-restart processo** | 3 | **3×400** (contatori azzerati) | 21 ms / 69 ms | 0 |

- **Store: memory per-istanza.** Con Redis **su**, su Redis risultano **0 chiavi `rl:*`** → lo store
  **non** è `RedisStore`. Motivazione: `createStore()` è valutato **una sola volta all'import del
  modulo** (boot); in quell'istante `redisClient.isReady` è ancora `false` (connect lazy) → `undefined`
  → `express-rate-limit` usa il `MemoryStore` di default.
- **Protezione effettivamente presente durante l'outage** (429 anche a Redis fermo): non dipende da Redis.
- **Nessuno swap dinamico dello store** possibile a runtime: la scelta è fissata al boot.
- **Contatori per-istanza**: non condivisi tra istanze e **persi al riavvio del processo** (3×400 dopo
  restart). Dimostrato.
- `DISABLE_RATE_LIMIT` è **ignorato in `production`** ([rateLimiter.js L45-48](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/middlewares/rateLimiter.js#L44-L51)): il bypass è ammesso solo fuori produzione e loggato.

### 19.7 `scanIterator` e invalidazione (FASE 6)

Fix mantenuto: `scanIterator` in `redis` 5.11.0 **yielda ARRAY di chiavi** per iterazione; i batch
(array/stringhe) vengono **normalizzati** prima di `DEL` (nessun array annidato passato a `DEL`).

Prove **contro Redis reale** (303 chiavi preparate: 300 target su più batch + 3 estranee):

| Run | Budget | before | after | afterDelay (+800 ms) | Estranee | Elapsed |
|---|---|---|---|---|---|---|
| A | default **1500 ms** | target 300 / foreign 3 | **target 0** / foreign 3 | target 0 / foreign 3 | **intatte** | 8 ms |
| B | **1 ms** (stress) | target 300 / foreign 3 | target 300 | **target 207** | **intatte** | 2 ms |

- Match vuoto: **nessun errore** (`emptyMatchError:null`).
- Più batch gestiti; estranee **mai** toccate.
- **Scansione non prosegue in background (FASE 6, punto 3):** con budget 1 ms il chiamante riceve timeout in ~2-4 ms,
  ma il loop interno si **ferma** entro il budget. Controllo a 3 checkpoint (0 / +1200 / +2400 ms) su due
  ripetizioni: conteggio target **stabile** (`207,207,207` e `204,204,204`), estranee intatte.
  → La scansione è **limitata e terminante**; può comunque applicare **un batch parziale** dopo il timeout
  (esito incerto, coerente con 19.3). Nessun commit intermedio con invalidazione errata.

### 19.8 Test eseguiti ed esito (FASE 7)

| Comando | Esito |
|---|---|
| Suite backend completa (`NODE_OPTIONS=--experimental-vm-modules NODE_ENV=test npx jest --runInBand --forceExit --coverage=false`) | **EXIT 0** — `Test Suites: 120 passed, 120 total`; `Tests: 1 skipped, 672 passed, 673 total`; `Time: 1039.523 s` |
| `backend/tests/redis.degradation.test.js` (mirati) | **24/24 PASS** |
| `backend/tests/discover.test.js` (in questa run) | **PASS** |
| Harness notifiche `QA_MODE=with-worker` | **EXIT 0** — PASS 7 / FAIL 0 / BLOCKED 0 |
| Harness notifiche `QA_MODE=event-identity` | **EXIT 0** — PASS 8 / FAIL 0 / BLOCKED 0 |
| Harness HTTP `scripts/qa-latency-http-redisdown.mjs` (UP / DOWN / RESTORE) | vedi 19.9 |

- La suite completa è stata rieseguita **sullo stato finale del codice** (dopo le modifiche a `cache.js`,
  `feedCache.service.js`, `redis.js`, `engagementScore.js` e ai test): **tutta verde**.
- **`discover.test.js`: PASS in questa run.** Un PASS **non** dimostra che la flakiness sospetta di §17.5
  sia risolta: resta **non riprodotta** e non viene dichiarata risolta per anteriorità.
- Harness notifiche rieseguiti perché i moduli Redis condivisi (`config/redis.js`) sono stati modificati.

### 19.9 Latenze HTTP UP / DOWN / RESTORE (FASE 7.4)

Harness [scripts/qa-latency-http-redisdown.mjs](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/scripts/qa-latency-http-redisdown.mjs),
**5 ripetizioni** per scenario, backend QA reale + worker di notifica; stato Redis controllato
esternamente (`docker stop/start` sul container QA).

| Fase | `create-post` | `follow` | `like` | `comment` |
|---|---|---|---|---|
| **UP** | 201 (med 47 / max 91 ms) | 200 (29 / 41) | 200 (69 / 80) | 201 (91 / 100) |
| **DOWN** | **503** (3 / 24) | **503** (3 / 3) | **503** (3 / 3) | **503** (3 / 3) |
| **RESTORE** | 201 (42 / 62) | 200 (28 / 29) | 200 (60 / 63) | 201 (83 / 86) |

- **UP / RESTORE**: effetto su Mongo presente (`mongoEffect:true`) e notifica **persistita** (~15-188 ms).
- **DOWN**: **tutte le rotte → 503 in ~3 ms**, `mongoEffect:false`, persistenza **skipped**.
- **Interpretazione corretta:** il DOWN con **503 auth** dimostra un **rifiuto rapido e sicuro**
  (nessun hang, nessun effetto collaterale), **non** che la rotta prosegua con cache assente.
  **Nessun bypass di autenticazione** è stato introdotto per ottenere successo HTTP.
- Latenze **tutte < 2 s** (target locale) incluso lo scenario Redis-down.

### 19.10 Dati potenzialmente stale e conflitto Mongo aperto

- **Stale fino al TTL**: se l'invalidazione (scan) fallisce o va in timeout, le cache di
  feed/ricerca/anti-cartello possono restare **stale fino alla scadenza del TTL**. Le decisioni di
  **autorizzazione/revoca** restano **fail-closed** e **non** si basano su cache stale; la **moderazione
  strict** non viene saltata.
- **Conflitto Mongo engagement — APERTO e FUORI SCOPE.** `updateInteractionHistory`
  ([engagementScore.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/services/engagementScore.js))
  ha ancora il conflitto `$push`/`$pull` sullo stesso array `events` (**Mongo error code 40**),
  **pre-esistente** al baseline. **Non** è stato corretto in questo task e **non** si dichiara
  "storia Mongo già scritta".

### 19.11 Limiti delle prove in questo ciclo

- **Prove browser (Playwright) NON rieseguite** su questo candidato: i risultati §17.3 restano quelli di
  `bf844a9` e **non** vengono attribuiti al candidato attuale. Il "browser smoke 4 passed / 3 skipped"
  citato nel task **non** è stato riprodotto qui.
- **Docker stack completo: NOT VERIFIED** in questo ciclo.
- **Crypto: DEFERRED** — nessuna modifica e nessun audit crypto in questo ciclo; perimetro escluso.
- **Conferma email**: invariata la condizione di §17.6 (mail catcher non disponibile) — **BLOCKED**.

### 19.12 Verdetto

- **BASE FUNZIONALE COMPLESSIVA: INCOMPLETE.**
  PASS: attese limitate `execRedis` (A–H), fail-closed auth/revoca → 503, modcache fail-open con
  rivalutazione autorevole, moderazione strict invariata, limite esplicito dei comandi pendenti,
  invalidazione scoped con normalizzazione batch e budget, rate limiter a runtime UP/OUTAGE/RESTORE
  senza hang, suite backend **120/120** verde, harness notifiche PASS.
  Mancano al PASS complessivo: conflitto Mongo engagement **aperto** (fuori scope), `discover.test.js`
  flakiness **non riprodotta**, conferma email **BLOCKED**, prove browser **non rieseguite** sul candidato.
- **Docker stack completo: NOT VERIFIED.** · **Crypto: DEFERRED.**
- **RILASCIO PUBBLICO: NO-GO** — permane il blocco mail catcher, il difetto Mongo engagement aperto e
  l'assenza di verifica su stack completo/browser per il candidato attuale.

**Nessuna dichiarazione di GO.**

---

## 20. Integrazione Gruppo 1 — ricerca e commenti (`integration/search-comments`, base `48f0190`) — esiti (2026-11-03)

Obiettivo (autorizzazione limitata al **Gruppo 1**): integrare **selettivamente** i fix funzionali di
**ricerca** e **commenti** dal working tree WIP (`/Users/ettore/Desktop/OFFICINA/VYBE`, **solo lettura**)
nel checkout QA, **preservando** Redis, sicurezza, crypto e configurazione QA già consolidati.

- **Base**: `48f019089437a4613bfe1c279d208fdc85fbd64f` (branch `fix/redis-http-degradation`), ricreata
  come branch `integration/search-comments`.
- **SHA finale**: **non esiste**. Tutti i risultati di §20 si riferiscono al **working tree della branch
  `integration/search-comments`, base `48f0190`** — non a un commit. Nessun `git add`/`commit`/`push`/
  `merge`/`deploy` è stato eseguito.

### 20.1 File integrati e provenienza (hunk selettivi)

| File | Provenienza | Natura dell'hunk integrato |
|---|---|---|
| [MainLayout.jsx](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/frontend/src/components/Layout/MainLayout.jsx) | WIP, hunk selettivo | import `SearchBar` + mount subordinato a `currentUser` (entry point ricerca). |
| [comment.controllers.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/controllers/comment.controllers.js) | WIP, hunk selettivo | `createNotification('comment', userId, post.author, post._id, 'Post')` — `ref` = **post**, non commento. `eventId`/deduplicazione/queue **invariati**. |
| [PostItem.jsx](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/frontend/src/components/Feed/PostItem.jsx) | WIP, hunk selettivo | `onClick={(e) => e.stopPropagation()}` sul wrapper della sola sezione commenti. Il payload di `handleSubmitComment` **non** è stato toccato. |
| [ThreadDetail.jsx](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/frontend/src/pages/ThreadDetail.jsx) | WIP, 2 hunk selettivi | consumo di `data?.comment` con **early-return** se assente (nessun fallback `|| data`): una risposta senza `comment` non diventa un commento visualizzabile. Applicato sia a `handleReplySubmit` sia a `handleInlineReply`. |
| [e2e/search.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/e2e/search.spec.js) | WIP, riallineato | 2 `test.fixme` → **4 test attivi** (ricerca reale, empty state, pagina senza query, errore API con risposta controllata). |
| [e2e/comments.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/e2e/comments.spec.js) | WIP + integrazione | 2 test attivi: creazione dal **dettaglio thread** (UI reale) e **eliminazione dalla superficie autore**. |
| [e2e/notifications.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/e2e/notifications.spec.js) | integrazione (append) | **solo** il nuovo `describe` "click su notifica di commento" (apre `/thread/<postId>` + risorsa reale). L'attesa asincrona del worker già presente nel candidato è **preservata** (76 righe aggiunte, 0 rimosse). |
| [backend/tests/comments.test.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/tests/comments.test.js) | WIP | test non-autore: **403** + documento invariato. |

Nessun intero file è stato copiato senza confronto degli hunk. Nessun manifest, lockfile, workflow,
compose o hook è stato toccato.

### 20.2 File WIP esplicitamente NON importati (protezione dalle regressioni)

Configurazione Redis (`execRedis`/`getOrThrow`), `isAuth`/`checkTokenRevocation`/`tokenBlacklist`,
`socket/index.js`, helper E2E con `baseURL` hardcoded, vecchi package manifest, vecchia configurazione
Playwright. Nell'helper E2E sono stati **preservati** la risoluzione del `baseURL` per progetto e
l'onboarding topic già presenti nel candidato. Il **conflitto Mongo `$push`/`$pull`** in
[engagementScore.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/services/engagementScore.js)
**resta aperto e fuori scope** (§19.10): ri-osservato nei log E2E (`updateInteractionHistory: upsert failed`),
**non** corretto e **non** nascosto; non ha bloccato gli scenari di accettazione.

### 20.3 Matrice scenario → test → esito (working tree branch)

| # | Scenario | Test | Profilo | Esito |
|---|---|---|---|---|
| 1 | Ricerca username → risultati reali + persistenza | `search.spec.js` | regression + prodlike | **PASS** |
| 2 | Ricerca termine inesistente → empty state | `search.spec.js` | regression + prodlike | **PASS** |
| 3 | `/search` senza query → invito | `search.spec.js` | regression + prodlike | **PASS** |
| 4 | Errore API ricerca → messaggio (**risposta controllata**, non prova del backend reale) | `search.spec.js` | regression + prodlike | **PASS** |
| 5 | Creazione commento dal **dettaglio thread** (UI reale, attesa POST, testo nel `<p>`, persistenza) | `comments.spec.js` test 1 | regression + prodlike | **PASS** |
| 6 | Eliminazione commento dalla **superficie autore** + non ricomparsa dopo refresh | `comments.spec.js` test 2 | regression (+ mobile) | **PASS** |
| 7 | Eliminazione commento (stesso scenario) | `comments.spec.js` test 2 | **prodlike** | **PASS** — corretto dall'**estensione §21** (era **FAIL** con `DELETE` HTTP 400, §20.5) |
| 8 | Notifica di follow: persistenza (worker) + badge + lista | `notifications.spec.js` test 1 | regression + prodlike | **PASS** |
| 9 | Click su notifica di commento → `/thread/<postId>` + risorsa reale | `notifications.spec.js` test 2 | regression + prodlike | **PASS** |
| 10 | Non-autore elimina commento → 403 + documento invariato | `comments.test.js` | backend jest | **PASS** |
| 11 | Ricerca accessibile e interazione commenti su **viewport mobile** | `search.spec.js` + `comments.spec.js` | mobile (regression) | **PASS** (6/6) |

**Distinzione dipendenze**: gli scenari 1–3, 5–9, 11 usano **backend reale**; lo scenario 4 usa una
**intercettazione** (`page.route`) per simulare l'errore — valida per quel test ma **non** prova del
backend reale.

### 20.4 Comandi eseguiti ed esito

| Comando | Profilo | Casi | Esito | Exit |
|---|---|---|---|---|
| `npm test -- comments.test.js` (backend) | jest ESM | 8 | **8 passed** | 0 |
| `npx vitest run <6 file componenti modificati>` (frontend) | vitest | 20 | **20 passed** (6 file) | 0 |
| `npx vitest run` (frontend, completo) | vitest | 178 | **178 passed** (50 file) | 0 |
| `npm test` (backend, completo) | jest ESM | 674 | **673 passed, 1 skipped, 0 failed** (120 suite) | 0 |
| `npx playwright test --config=playwright.qa.config.js search+comments+notifications` | regression + prodlike | 16 | **15 passed, 1 failed** | 1 |
| `npx playwright test --config=<harness mobile temporaneo>` search+comments | mobile-regression (Pixel 7, harness temporaneo **non versionato**, rimosso a fine collaudo) | 6 | **6 passed** | 0 |
| `npx eslint` + `npx prettier --check` (file modificati) | frontend | — | 0 errori, 2 warning preesistenti (`react-hooks/exhaustive-deps` su `ThreadDetail.jsx` r. 188/221, non nei hunk modificati); prettier OK | 0 |
| `npx eslint` + `npx prettier --check` (file modificati) | backend | — | 0 errori; prettier OK | 0 |

Il comando E2E ha usato **`playwright.qa.config.js` del candidato** (non il bootstrap legacy): servizi
Mongo/Redis QA dedicati con identità verificata, DB distinti per profilo, porte 5011/5012/5183/5184
libere (nessun server stale, `reuseExistingServer: false`), configurazione esterna, worker notifiche
attivo (heartbeat `mongoReady:true`, `redisReady:true`). **Nessun bypass dei profili è stato modificato**
per ottenere il verde.

> **Estensione §21 (2026-11-04):** dopo il fix DELETE l'intera suite E2E è stata **rieseguita** —
> **16 passed / 0 failed, exit 0** in entrambi i profili. Dettagli in §21.6.

### 20.5 Difetto DELETE commento — **CORRETTO** dall'estensione §21

`DELETE /api/v1/comments/:commentId` passava da `requireTopicMembership('comment')`, che risolveva il
`topic` da body/query/params o rispondeva `400`. L'istanza client `frontend/src/api/commentApi.js`
(`deleteComment`) **non invia `topic`** ⇒ in profilo production-like (bypass topic inattivo) la DELETE
rispondeva **400**, e lo scenario 7 falliva. Il difetto era **identico nel WIP** (stessa assenza di `topic`
lato client e stesso middleware lato route): **non** una regressione di questa integrazione.

Nell'**estensione autorizzata §21** il difetto è stato **corretto** derivando il topic dalla **risorsa**
(`commento → post → topic`) lato server, **senza** indebolire ownership, membership o altre protezioni e
**senza** toccare `commentApi.js`. Lo scenario 7 risulta ora **PASS** in entrambi i profili.

### 20.6 Osservazione UI mobile fuori scope (NON corretta)

Su viewport mobile il **banner cookie** (`fixed z-[60]`) copre la **reply bar sticky** di
`ThreadDetail` (`fixed … z-40`) e **intercetta il click** sul submit del commento. La verifica mobile
è stata resa eseguibile chiudendo il banner come farebbe un utente reale (`dismissCookieBanner`, stesso
pattern di `e2e/pages/AuthPage.js`): **nessuna asserzione indebolita** — la POST reale resta verificata.
L'overlap `z-60` vs `z-40` è un **difetto di layout preesistente**, non correlato ai file integrati
(nessuno tocca la reply bar), quindi **riportato e non corretto** (fuori perimetro).

### 20.7 Registro fixme — aggiornamento

I 4 `test.fixme` di ricerca/commenti sono **chiusi** nel working tree di questa branch (test attivi e
passati: scenari 1–6, 11). Il `test.fixme` **delete-post** di `e2e/posts.spec.js` **resta separato** e
invariato. Nessun gap chat o fixme fuori scope è dichiarato risolto. Dettaglio in §5.

### 20.8 Limiti, residui e blocchi

- **Scenario 7 (prodlike) RISOLTO** dall'**estensione §21** (fix lato route/middleware, **senza** toccare
  `commentApi.js`): ora **PASS** in entrambi i profili.
- **Conflitto Mongo engagement `$push`/`$pull`**: **APERTO** e fuori scope (§19.10).
- **Conferma email**: condizione invariata (§17.6) — **BLOCKED** (mail catcher non disponibile).
- **Gruppi 2 e 3, SSRF, infrastruttura**: **non autorizzati** e non eseguiti in questo ciclo.
- **SHA**: i risultati valgono per il working tree (base `48f0190`), non per un commit.

### 20.9 Verdetto

- **BASE FUNZIONALE — Gruppo 1 (ricerca + commenti): PASS**, **senza eccezioni** dopo l'**estensione §21**
  (il precedente fallimento prodlike della DELETE commento è **corretto**, §20.5). Ricerca (4/4 ×2 profili),
  creazione commento dal thread (×2 profili), eliminazione commento (ora ×2 profili), notifiche follow +
  click (×2 profili), 403 non-autore: **PASS**. Suite backend verde (1 skip `deletePost` preesistente) e
  Vitest 178/178.
- **RILASCIO PUBBLICO: NO-GO.** Permangono i blocchi già noti (§19.12): conferma email **BLOCKED**,
  difetto Mongo engagement **aperto**, verifica su stack completo non eseguita in questo ciclo.
  **Nessuna dichiarazione di GO.**

---

## 21. Estensione Gruppo 1 — fix DELETE commento (`integration/search-comments`, base `48f0190`) — esiti (2026-11-04)

**Autorizzazione**: estensione **singola e limitata** del Gruppo 1, unico perimetro: correggere il
`DELETE` commento che in profilo production-like rispondeva **HTTP 400**. Nessun `git add`/`commit`/
`push`/`merge`/`deploy` eseguito. Sorgente WIP (`/Users/ettore/Desktop/OFFICINA/VYBE`) **solo lettura**.
Nessun bypass topic/auth, nessuna guardia rimossa senza verifica equivalente, nessuna modifica crypto,
nessuna modifica ai fix Redis consolidati, nessun nuovo skip/fixme, nessuna asserzione indebolita.

- **Base**: `48f019089437a4613bfe1c279d208fdc85fbd64f`. Sviluppo sul **working tree** di
  `integration/search-comments`. **SHA finale: non esiste** — tutti i risultati sono riferiti al *working tree*.

### 21.1 Causa confermata

Percorso completo ispezionato:

- **Azione UI**: [PostItem.jsx](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/frontend/src/components/Feed/PostItem.jsx)
  → `commentApi.deleteComment(commentId)` (pulsante visibile solo all'autore).
- **Client**: [commentApi.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/frontend/src/api/commentApi.js)
  `deleteComment = (commentId) => client.delete(`/comments/${commentId}`)` — **nessun body/query `topic`**.
- **Route**: `DELETE /api/v1/comments/:commentId` → `isAuth → authLimiter → requireTopicMembership('comment') → deleteComment`.
- **Validator/gate**: `requireTopicMembership('comment')` risolveva il topic da
  `req.body?.topic || req.query?.topic || req.params?.topic`; **nessuna delle tre** popolata dalla DELETE
  ⇒ risposta `400` con `code: 'VALIDATION_ERROR'` ("Topic richiesto").
- **Controller** [comment.controllers.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/controllers/comment.controllers.js):
  `deleteComment` usa `req.userId`, verifica ownership, **non legge mai `req.body.topic`**.
- **Relazione risorsa**: `Comment.post → Post.topic` (default `'general'`).

Il `400` è stato **riprodotto empiricamente**: revertendo temporaneamente la route allo stato "rotto"
(handler senza risoluzione del topic) il test D (DELETE senza topic) è diventato `Expected 200 / Received 400`
e il test C (topic client incoerente `geopolitica` vs post) `Expected 403 / Received 200` (bypass del gate
consentito). Ripristinato il fix, entrambi tornano coerenti. **Causa confermata: il `400` derivava realmente
dal `topic` mancante nella DELETE**, non da ownership o altre guardie.

### 21.2 Contratto e policy DELETE (invariata)

- **Chi può eliminare**: solo l'**autore** del commento (`comment.author === req.userId`); altrimenti `403`.
  Non esiste eccezione admin sulla route utente (verificato, §21.4 F).
- **Topic effettivo**: derivato **dalla risorsa** `commento → post → topic`. Il client **non** è fonte
  autorevole del topic.
- **Topic inviato dal client**: se presente **deve coincidere** con quello della risorsa; un valore diverso
  ⇒ `403 FORBIDDEN` (non consente il DELETE). Non è mai l'unica prova di autorizzazione.
- **Autore non più membro del topic**: la membership è verificata **dopo**, via `requireTopicMembership('comment')`
  sul topic derivato ⇒ `403 NOT_MEMBER` (comportamento intenzionale esistente, **non** rilassato).
- **Nessuna auto-iscrizione** al topic durante la DELETE; `userId`/`authorId` inviati dal client **mai** usati.

Nessuna nuova policy di prodotto introdotta: è stato corretto **solo** il disallineamento UI/API.

### 21.3 Correzione minima (file/hunk aggiunti rispetto ai 9 iniziali)

File **nuovi** nel perimetro dell'estensione (non presenti nei 9 del Gruppo 1):

| File | Natura dell'hunk |
|---|---|
| [topicAccess.middleware.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/middlewares/topicAccess.middleware.js) | nuovo `resolveCommentTopicContext`: valida `commentId` (`400` se malformato), carica il commento (`404` se assente), deriva `Post.topic` (`404` se post assente), rifiuta un topic client incoerente (`403`), imposta `req.topic`. `requireTopicMembership` ora **preferisce `req.topic`** (fallback invariato). |
| [comment.routes.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/routes/comment.routes.js) | la DELETE inserisce `resolveCommentTopicContext` **prima** di `requireTopicMembership('comment')`; import aggiornato. |

File **già nei 9** e ulteriormente toccati dall'estensione:

| File | Natura della modifica |
|---|---|
| [comments.test.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/tests/comments.test.js) | nuovo `describe` "gate reale senza bypass" con 7 test A–G (§21.4). |
| [comments.spec.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/e2e/comments.spec.js) | test eliminazione dalla superficie autore: attende la DELETE reale, verifica assenza in UI e dopo refresh. |
| [CORE_FUNCTIONAL_MATRIX.md](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/docs/qa/CORE_FUNCTIONAL_MATRIX.md) | aggiornamento §20 e questa §21. |

`frontend/src/api/commentApi.js` **non** è stato modificato. L'hunk in `comment.controllers.js`
(`createNotification(…, post._id, 'Post')`) appartiene al Gruppo 1 (§20.1), **non** all'estensione.

### 21.4 Test backend di autorizzazione (A–G)

`tests/comments.test.js` → `describe('DELETE /api/v1/comments/:id — gate reale senza bypass')`, con helper
`withRealTopicGate` (imposta `TOPIC_ACCESS_BYPASS='false'` in `try/finally` → la policy reale è verificata
**senza** indebolirla) e `joinTopic`/`seedPostAndComment`.

| # | Caso | Atteso | Esito |
|---|---|---|---|
| A | Autore autorizzato, topic client coincidente | `200`, commento assente | PASS |
| D | Topic assente → derivato dalla risorsa | `200` | PASS |
| C | Topic client diverso da quello del post | `403`, commento invariato | PASS |
| B | Non-autore (membro del topic) elimina | `403`, documento invariato | PASS |
| G | Autore non membro del topic | `403 NOT_MEMBER`, invariato | PASS |
| F | Nessuna eccezione admin (commento altrui) | `403` | PASS |
| E | `commentId` malformato / commento inesistente | `400` / `404` | PASS |

Nessun ramo di policy è stato lasciato implicito; le eccezioni admin sono state **verificate assenti** (F),
**non** introdotte.

### 21.5 Regressione

| Comando | Casi | Esito | Exit |
|---|---|---|---|
| `npm test -- comments.test.js` | 15 | **15 passed** | 0 |
| `npm test -- topicAccess.unit + topicJoin.integration + comment.controllers + security.authorization` | 20 | **20 passed** | 0 |
| `npm test` (backend, completo) | 681 | **679 passed, 1 skipped, 1 failed** (`rateLimit`, flaky) | 1 |
| `npm test -- rateLimit.test.js` (isolato) | 4 | **4 passed** (conferma flakiness) | 0 |
| `npx vitest run` (frontend, completo) | 178 | **178 passed** (50 file) | 0 |
| `npx eslint` (file modificati) | — | frontend 0 errori / 8 warning; backend 0 errori / 3 warning | 0 |
| `npx prettier --check` (file di **codice** modificati) | — | OK | 0 |
| `npx prettier --check docs/qa/CORE_FUNCTIONAL_MATRIX.md` | — | **non conforme già alla base `48f0190`** (pre-esistente); §21 segue lo stile del documento, nessuna riformattazione globale | — |

Il fallimento `rateLimit.test.js` è **flaky** (passa isolato 4/4) e **non** correlato ai file toccati
(nessun hunk riguarda il rate limiter); **riportato, non mascherato** con skip. Lo `it.skip` backend
(`admin.service.test.js:212`) è **preesistente** e invariato.

### 21.6 E2E per profilo

`npx playwright test --config=playwright.qa.config.js search+comments+notifications`:

| Profilo | Casi | Esito |
|---|---|---|
| `regression` (`NODE_ENV=test`) | 8 | **8 passed** |
| `prodlike` (`NODE_ENV=development`) | 8 | **8 passed** |
| **Totale** | 16 | **16 passed / 0 failed, exit 0** |

Il test autore della DELETE verifica: **DELETE riuscito** (risposta reale), **commento assente nella UI**,
**commento ancora assente dopo refresh**. Lo scenario 7 (prodlike), prima `FAIL` con HTTP 400 (§20.5),
è ora `PASS` in entrambi i profili.

**Nota sui profili**: `prodlike` è `NODE_ENV=development` con le protezioni e le deroghe già documentate
(§7, §17.2) — **non** è una produzione completa. I **bypass dei profili non sono stati modificati**.

### 21.7 Worker QA residuo — stato processi

- PID **41053** verificato **prima** dell'arresto (`NODE_ENV=development`, DB `…_prodlike`, Redis QA `50917`,
  cwd QA) → **appartenente alla run**. Arrestato in modo controllato (`SIGTERM`), shutdown entro il timeout del
  worker. **Stato attuale: non più in esecuzione** (`ps -p 41053` → assente; nessun processo
  `notificationWorker` attivo).
- **Container QA di base invariati**: `…-redis` e `…-mongo` **Up** (nessun `FLUSHALL`/`FLUSHDB`, nessun
  arresto di processi estranei).

### 21.8 Residui aperti

- **Conflitto Mongo engagement `$push`/`$pull`** ([engagementScore.js](file:///Users/ettore/Desktop/OFFICINA/VYBE-QA-bf844a9/backend/services/engagementScore.js)):
  **APERTO**, fuori scope (§19.10). Ri-osservato nei log E2E (`updateInteractionHistory: upsert failed`),
  **non** corretto e **non** nascosto; non ha bloccato gli scenari.
- **Conferma email**: **BLOCKED** (mail catcher non disponibile, §17.6).
- **Gruppi 2 e 3, SSRF, infrastruttura**: non autorizzati, non eseguiti.
- **Registro fixme/skip**: **invariato** — nessun nuovo skip/fixme; conteggio §5 e §20.7 confermati
  (working tree: 1 `test.fixme` E2E `posts.spec.js` + 1 `it.skip` backend `admin.service.test.js`).

### 21.9 Verdetto

- **BASE FUNZIONALE — Gruppo 1 (ricerca + commenti): PASS senza eccezioni.** Il fallimento prodlike della
  DELETE commento è **corretto** lato route/middleware **senza** indebolire ownership, membership o altre
  protezioni e **senza** toccare `commentApi.js`.
- **RILASCIO PUBBLICO: NO-GO.** Permangono i blocchi noti (§19.12, §21.8): conferma email **BLOCKED**,
  conflitto Mongo engagement **aperto**, verifica su stack completo non eseguita. **Nessuna dichiarazione di GO.**

---

**Avvertenza finale**: questa matrice descrive *cosa esiste nel codice*, non *cosa è verificato*.
Lo stato "IMPLEMENTED" non implica copertura di test né assenza di difetti. **Nessuna
dichiarazione di "production-ready" è espressa.** Il residuo §10.1 #6 (conferma email non
verificata) è dichiarato "superato" dalla run §12 con mail catcher reale: **tale evidenza appartiene
al working tree del repo principale e NON è riproducibile da `bf844a9`**; **la verifica della
conferma email sul candidato, in questo ciclo, è BLOCKED** (mail catcher non disponibile, §17.6).

## 22. E2EE v2 — Fase 1

### 22.1 Perimetro implementato

Implementazione **additiva** della Fase 1 del contratto E2EE v2, limitata a:

- nuovi modelli Mongoose:
  - `Device`
  - `SignedPreKey`
  - `OneTimePreKey`
  - `EncryptedBackup`
- nuovi servizi:
  - `device.service.js`
  - `prekey.service.js`
  - `backup.service.js`
- nuovi endpoint HTTP:
  - `POST /api/v1/devices`
  - `GET /api/v1/devices`
  - `DELETE /api/v1/devices/:deviceId`
  - `POST /api/v1/devices/:deviceId/prekeys`
  - `GET /api/v1/users/:userId/prekey-bundle`
  - `POST /api/v1/backup`
  - `GET /api/v1/backup`
  - `DELETE /api/v1/backup`

**Esclusioni confermate dal perimetro:**

- `message.service.js` **non modificato**
- nessuna modifica alla logica messaggi esistente
- nessuna modifica alla crittografia legacy
- nessuna modifica ai percorsi chat/socket legacy

### 22.2 Vincoli rispettati

- autenticazione obbligatoria su tutti gli endpoint nuovi (`isAuth`)
- CSRF applicato alle mutazioni tramite `verifyCsrf` globale
- validazione ownership `deviceId -> userId`
- validazione `prekeyId -> deviceId` nel servizio di consumo/reservation
- rifiuto dei campi vietati nei payload (`privateKey`, `rootKey`, `chainKey`, `skippedKeys`,
  `conversationKey`, `recoveryPhrase`, `plaintext`, ecc.)
- nessuna private key in chiaro nei nuovi modelli
- nessun salvataggio di `rootKey`, `chainKey`, `skippedKeys` o `conversationKey`
- backup conservato come blob opaco con `ciphertext`/`iv`/`authTag`

### 22.3 File introdotti / toccati

**Nuovi file**

- `backend/utils/e2eeV2.js`
- `backend/models/device.model.js`
- `backend/models/signedPreKey.model.js`
- `backend/models/oneTimePreKey.model.js`
- `backend/models/encryptedBackup.model.js`
- `backend/services/device.service.js`
- `backend/services/prekey.service.js`
- `backend/services/backup.service.js`
- `backend/controllers/e2ee.controllers.js`
- `backend/routes/e2ee.routes.js`
- `backend/tests/device.service.test.js`
- `backend/tests/prekey.service.test.js`
- `backend/tests/backup.service.test.js`

**File modificati**

- `backend/app.js` (mount additivo di `e2ee.routes.js`)
- `docs/qa/CORE_FUNCTIONAL_MATRIX.md` (sola nuova sezione §22)

### 22.4 Verifica mirata

| Test file | Ambito | Esito |
|---|---|---|
| `tests/device.service.test.js` | registrazione/lista/revoca device, auth, CSRF, forbidden fields, ownership | PASS |
| `tests/prekey.service.test.js` | bundle pubblico, reservation OTK, hard-fail senza OTK, ownership consume, rotazione prekey, revoca device | PASS |
| `tests/backup.service.test.js` | create/get/delete backup, ownership, forbidden fields, KDF richiesto, blob opaco | PASS |

**Comando eseguito**

| Comando | Esito | Exit |
|---|---|---|
| `npm test -- device.service.test.js prekey.service.test.js backup.service.test.js --runInBand` | **3 suite passed, 26 test passed** | 0 |
| `npx eslint backend/utils/e2eeV2.js ... backend/tests/backup.service.test.js backend/app.js` | **OK** | 0 |

Dettaglio run finale:

- **Test Suites**: 3 passed / 3 total
- **Tests**: 19 passed / 19 total
- **Snapshots**: 0

### 22.5 Evidenze di sicurezza / comportamento

- il backend registra solo materiale pubblico per `Device`, `SignedPreKey` e `OneTimePreKey`
- la firma della `signedPreKey` viene verificata lato backend
- il bundle pubblico riserva atomicamente una `OneTimePreKey` disponibile; se il pool è esaurito
  restituisce **503 `PREKEY_BUNDLE_UNAVAILABLE`** senza bundle degradato, senza reservation e senza
  consumo di `SignedPreKey`
- il backup rimane **opaco lato server**: il servizio non tenta di decifrare né interpretare il
  contenuto del `ciphertext`
- un device revocato:
  - non può ricevere nuove prekey rotation
  - non può essere usato per creare nuovi backup
  - non viene più esposto come device attivo per il prekey bundle

### 22.6 Decisioni aperte / limiti noti

- policy finale su revoca dell'ultimo device attivo: **non bloccante in questa Fase 1**
- policy su bundle senza `OneTimePreKey`: **hard-fail obbligatorio** `503 PREKEY_BUNDLE_UNAVAILABLE`
- scope definitivo del backup (`sessionArchive` completo vs sole long-term keys): **aperto**
- Fase 1 implementata **senza** integrazione con invio/ricezione messaggi E2EE v2; la pipeline
  messaggi resta legacy e fuori perimetro

### 22.7 Verdetto Fase 1

- **BASE FUNZIONALE — E2EE v2 Fase 1: PASS**
- **RILASCIO PUBBLICO: NO-GO** per lo scope E2EE v2 completo, poiché la Fase 1 copre solo modelli,
  key envelope e API device/prekey/backup; l'integrazione dei messaggi E2EE v2 è ancora fuori
  perimetro.

## 23. E2EE v2 — Milestone 2A

### 23.1 Scope

Milestone 2A introduce un percorso backend dedicato per:

- creazione conversazione `E2EE_V2`
- bootstrap reservation single-use con ownership esplicita
- relay/persistenza di messaggi cifrati come envelope opachi
- lettura cronologia E2EE_V2 con paginazione a cursor
- soft delete server-side con tombstone ed esclusione da API/realtime

Vincoli rispettati:

- `backend/services/message.service.js` non modificato
- pipeline legacy messaggi non modificata
- frontend non modificato
- handler socket esistenti non modificati

### 23.2 File introdotti / toccati

**Nuovi file**

- `backend/models/bootstrapReservation.model.js`
- `backend/services/bootstrapReservation.service.js`
- `backend/services/e2eeMessage.service.js`
- `backend/controllers/e2eeMessage.controllers.js`
- `backend/routes/e2eeMessage.routes.js`
- `backend/tests/e2eeMessage.service.test.js`
- `backend/tests/e2eeMessage.api.test.js`

**File modificati**

- `backend/models/conversation.model.js`
- `backend/models/message.model.js`
- `backend/app.js`
- `docs/qa/CORE_FUNCTIONAL_MATRIX.md`

### 23.3 Copertura attesa

- creazione conversazione `E2EE_V2` con binding device e `sessionState`
- creazione bootstrap reservation con scadenza 10 minuti
- hard-fail `503 PREKEY_BUNDLE_UNAVAILABLE` in assenza di OTK
- rifiuto `409 BOOTSTRAP_RESERVATION_INVALID` per reservation scaduta, consumata o di altro device
- persistenza di `prekey_message` e `ratchet_message` senza plaintext
- shape flat su API dedicate `/api/v1/e2ee/...`
- cronologia con cursor e messaggi soft-deleted esclusi
- soft delete con `deletedAt` e `deletedBy`
- relay realtime dedicato `e2ee:message:new` senza usare la pipeline legacy

### 23.4 Evidenze di sicurezza / comportamento

- il backend non cifra né decifra `E2EE_V2`
- il backend non salva `plaintext`, `privateKey`, `rootKey`, `chainKey`, `skippedKeys` o
  `conversationKey`
- la bootstrap reservation è vincolata a:
  - `initiatorUserId`
  - `initiatorDeviceId`
  - `responderUserId`
  - `responderDeviceId`
  - `signedPreKeyId`
  - `oneTimePreKeyId`
- il consumo della reservation avanza lo stato server-side solo per:
  - reservation -> `CONSUMED`
  - one-time prekey -> `consumed`
- il messaggio soft-deleted resta nel DB ma viene escluso da fetch, paginazione e relay realtime

### 23.5 Limiti noti

- la convivenza legacy/E2EE_V2 è supportata a livello schema e route dedicate, ma il path legacy
  continua a usare il lookup storico su `participantsKey`
- il relay realtime E2EE_V2 è emesso lato service via room utente, senza introdurre un nuovo
  handler socket in questa milestone
- multi-device reale resta fuori scope: Milestone 2A assume un solo device attivo per utente
