# VYBE - Social Network

[![CI](https://img.shields.io/github/actions/workflow/status/OWNER/REPO/ci.yml?branch=main&label=CI)](https://github.com/OWNER/REPO/actions/workflows/ci.yml)
[![Coverage](https://img.shields.io/codecov/c/github/OWNER/REPO?label=coverage)](https://app.codecov.io/gh/OWNER/REPO)
[![Coverage Placeholder](https://img.shields.io/badge/coverage-80%25-green)](#)
[![Security Scan](https://img.shields.io/github/actions/workflow/status/OWNER/REPO/ci.yml?branch=main&label=Security%20Scan)](https://github.com/OWNER/REPO/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-MIT-blue)](#license)

VYBE è una piattaforma social moderna e reattiva che permette agli utenti di condividere post, interagire tramite like e commenti, e seguire altri profili in tempo reale. Costruita con focus su scalabilità, sicurezza e user experience fluida.

## Tech Stack

| Componente | Tecnologia |
|------------|------------|
| **Frontend** | React 18, Vite, Redux Toolkit, Tailwind CSS |
| **Backend** | Node.js (ES Modules), Express 4 |
| **Database** | MongoDB, Mongoose ODM |
| **Realtime** | Socket.IO 4 |
| **Storage** | Cloudinary (Media hosting) |
| **Auth** | JWT (httpOnly cookies), bcryptjs |

## Prerequisiti

Assicurati di avere installato:
- [Node.js](https://nodejs.org/) (versione 18 o superiore)
- [npm](https://www.npmjs.com/)
- Un database [MongoDB](https://www.mongodb.com/) (locale o Atlas)
- Un account [Cloudinary](https://cloudinary.com/) per l'upload delle immagini

## Setup Rapido

Segui questi passaggi per avviare il progetto in locale:

### 1. Clona il repository
```bash
git clone https://github.com/tuo-username/vybe.git
cd vybe
```

### 2. Setup Backend
```bash
cd backend
npm install

# Copia il file di esempio delle variabili d'ambiente
cp .env.example .env

# Modifica .env con i tuoi parametri (vedi sezione Variabili d'Ambiente)
```

### 3. Setup Frontend
```bash
cd ../frontend
npm install

# Copia il file di esempio delle variabili d'ambiente
cp .env.example .env

# Modifica .env (vedi sezione Variabili d'Ambiente)
```

### 4. Avvio in Development
Apri due terminali separati:

**Terminale 1 (Backend):**
```bash
cd backend
npm run dev
```

**Terminale 2 (Frontend):**
```bash
cd frontend
npm run dev
```

L'applicazione sarà accessibile su `http://localhost:5173`.

## Variabili d'Ambiente

### Backend (`backend/.env`)

| Variabile | Descrizione | Esempio | Required |
|-----------|-------------|---------|----------|
| `PORT` | Porta del server Express | `5001` | Sì |
| `MONGO_URI` | Stringa di connessione MongoDB | `mongodb+srv://...` | Sì |
| `JWT_SECRET` | Chiave segreta per firmare i token | `supersecretkey` | Sì |
| `CORS_ORIGIN` | URL del frontend (separati da virgola) | `http://localhost:5173` | Sì |
| `CLOUDINARY_CLOUD_NAME` | Nome cloud Cloudinary | `mycloud` | Sì |
| `CLOUDINARY_API_KEY` | API Key Cloudinary | `123456789` | Sì |
| `CLOUDINARY_API_SECRET` | API Secret Cloudinary | `abcdef...` | Sì |
| `NODE_ENV` | Ambiente (`development` o `production`) | `development` | No (default: dev) |

### Frontend (`frontend/.env`)

| Variabile | Descrizione | Esempio | Required |
|-----------|-------------|---------|----------|
| `VITE_API_URL` | URL base dell'API backend | `http://localhost:5001` | Sì |

## Struttura Progetto

```
vybe/
├── backend/                # Server Node.js
│   ├── config/             # Configurazioni (DB, Cloudinary, Token)
│   ├── controllers/        # Logica di business (Auth, Post, User)
│   ├── middlewares/        # Auth check, Error handling, Multer
│   ├── models/             # Schemi Mongoose
│   ├── routes/             # Definizioni endpoint API
│   ├── utils/              # Helper functions e Classi (AppError)
│   ├── index.js            # Entry point server
│   └── socket.js           # Configurazione Socket.IO
│
└── frontend/               # Client React
    ├── public/             # Assets statici
    ├── src/
    │   ├── api/            # Chiamate Axios al backend
    │   ├── components/     # Componenti UI riutilizzabili
    │   ├── pages/          # Pagine principali (Home, Profile, Auth)
    │   ├── redux/          # State management (Slices, Store)
    │   └── App.jsx         # Routing e Layout principale
```

## Load Test con k6

Per eseguire test di carico su API e WebSocket utilizziamo [k6](https://k6.io/). k6 non è una dipendenza npm: installalo globalmente sul tuo sistema.

Installazione:
- macOS (Homebrew):
  ```bash
  brew install k6
  ```
- Linux (Debian/Ubuntu):
  ```bash
  sudo apt update && sudo apt install -y gnupg2 ca-certificates
  curl -fsSL https://dl.k6.io/key.gpg | sudo gpg --dearmor -o /usr/share/keyrings/k6-archive-keyring.gpg
  echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
  sudo apt update && sudo apt install -y k6
  ```

Script:
- `backend/scripts/load-test.js` definisce 3 scenari:
  1) 50 VU per 30s → GET `/api/posts/feed` (richiede cookie di sessione)
  2) 20 VU per 30s → POST `/api/auth/signin`
  3) 30 connessioni simultanee WebSocket (Socket.IO engine endpoint)

Esecuzione (in due terminali):
1) Avvia backend su `http://localhost:5001`
2) Lancia k6 impostando le credenziali di test:
   ```bash
   BASE_URL=http://localhost:5001 \
   K6_EMAIL="<email_di_test>" \
   K6_PASSWORD="<password_di_test>" \
   k6 run backend/scripts/load-test.js
   ```

Soglie:
- p95 < 500ms, error rate < 1% (HTTP e WS)

## API Endpoints Principali

### Auth (`/api/auth`)
| Metodo | Path | Auth | Descrizione |
|--------|------|------|-------------|
| POST | `/signup` | No | Registrazione nuovo utente |
| POST | `/signin` | No | Login (setta cookie httpOnly) |
| POST | `/logout` | Sì | Logout (cancella cookie) |
| GET | `/me` | Sì | Ottieni dati utente corrente |

### User (`/api/user`)
| Metodo | Path | Auth | Descrizione |
|--------|------|------|-------------|
| GET | `/profile/:username` | Sì | Profilo pubblico utente |
| POST | `/follow/:id` | Sì | Segui/Smetti di seguire utente |
| GET | `/suggested` | Sì | Utenti suggeriti |

### Posts (`/api/posts`)
| Metodo | Path | Auth | Descrizione |
|--------|------|------|-------------|
| POST | `/create` | Sì | Crea nuovo post (supporta media) |
| GET | `/feed` | Sì | Feed globale paginato |
| GET | `/feed/following` | Sì | Feed utenti seguiti paginato |
| PUT | `/:id/like` | Sì | Toggle like su un post |

### Comments (`/api/comments`)
| Metodo | Path | Auth | Descrizione |
|--------|------|------|-------------|
| POST | `/create` | Sì | Aggiungi commento a un post |
| GET | `/:postId` | Sì | Lista commenti di un post |

## Troubleshooting

### 1. CORS Error nel browser
**Sintomo:** Richieste bloccate con messaggio "Access-Control-Allow-Origin".
**Soluzione:** Verifica che `CORS_ORIGIN` nel `.env` del backend corrisponda esattamente all'URL su cui gira il frontend (es. `http://localhost:5173` senza slash finale).

### 2. Cookie non inviato / Login non persiste
**Sintomo:** Dopo il login, le chiamate successive falliscono con 401 Unauthorized.
**Soluzione:** Assicurati che il client Axios/Fetch abbia `withCredentials: true` impostato. In development, i browser moderni potrebbero bloccare i cookie `SameSite=None` se non sono su HTTPS; usa `SameSite=Lax` in locale (gestito automaticamente dal backend).

### 3. Errore connessione MongoDB
**Sintomo:** "MongoServerError: bad auth : Authentication failed".
**Soluzione:** Controlla che `MONGO_URI` includa username e password corretti. Se usi caratteri speciali nella password, assicurati che siano URL-encoded. Verifica anche che l'IP sia in whitelist su MongoDB Atlas.

## TODO

- Portare la coverage backend a >=70% linee/global:
  - backend/controllers/admin.controller.js
  - backend/controllers/auth.controllers.js
  - backend/controllers/block.controllers.js
  - backend/controllers/bookmark.controllers.js
  - backend/controllers/comment.controllers.js
  - backend/controllers/message.controllers.js
  - backend/controllers/notification.controller.js
  - backend/controllers/post.controllers.js
  - backend/controllers/report.controllers.js
  - backend/controllers/search.controller.js
  - backend/controllers/thread.controllers.js
  - backend/controllers/user.controllers.js
  - backend/controllers/user.delete.controllers.js
  - backend/middlewares/isAdmin.js
  - backend/middlewares/isAuth.js
  - backend/middlewares/multer.js
  - backend/middlewares/swaggerBasicAuth.js
  - backend/middlewares/validators/search.validators.js
  - backend/utils/monitoring.js
  - backend/utils/urlMetadata.js
 
  - ## Algoritmi AI - Vantaggio Competitivo

VYBE integra una suite di algoritmi AI proprietari per creare un'esperienza sicura e meritocratica:

### 1. Cyberbullying & Content Moderation
- **`backend/python/services/cyberbullying_detector.py`** — Modello NLP (transformer-based) per rilevare insulti, minacce e linguaggio tossico in italiano/inglese. Score da 0 a 1, blocco automatico sopra soglia configurabile.
- **`backend/middlewares/contentModerator.js`** — Middleware Express che chiama il detector Python via HTTP e blocca post/commenti con contenuto tossico prima del salvataggio su DB.
- **`backend/services/aiModeration.service.js`** + **`backend/middlewares/aiModerator.js`** — Pipeline di moderazione AI resiliente (timeout, retry con backoff, circuit breaker, modalità `strict`/`async`/`disabled`). Vedi la sezione dedicata più sotto.

### 2. NSFW Detection
- **`backend/python/services/nsfw_detector.py`** — Analisi immagini/video tramite modello CNN (NSFWJS-compatible). Classifica contenuto in `safe`, `suggestive`, `explicit`. Integrato nell'upload pipeline di Cloudinary.

### 3. Shadow Score
- **`backend/services/shadowScore.service.js`** — Sistema di reputazione utente basato su: engagement rate, report ricevuti, contenuti rimossi, età account. Score aggregato usato per throttling del feed e visibilità dei post.

### 4. Anti-Cartello 360°
- **`backend/services/antiCartello.js`** — Rileva comportamenti coordinati inautentici: follow/unfollow massivi, like bombing, account multipli con stesso IP/fingerprint, schemi di engagement artificiale. Azioni automatiche: shadow-ban, rate limiting, segnalazione admin.

### Pipeline di Moderazione AI resiliente

La pipeline è progettata per non bloccare né degradare la piattaforma quando il servizio AI (sidecar Python) è lento, offline o in errore.

```
                 ┌──────────────────────────────────────────────┐
   POST /create  │  1. creazione post/commento (routes)          │
   ------------> │     isAuth → upload → validator → topicAccess │
                 │     → contentModerator (termini/API esterne)  │
                 └───────────────────────┬──────────────────────┘
                                         v
                 ┌──────────────────────────────────────────────┐
                 │  2. aiModerator.middleware                    │
                 │     legge testo + imageUrls e chiama           │
                 │     aiModeration.service.evaluateContent()     │
                 └───────────────────────┬──────────────────────┘
                                         v
        ┌────────────────────────────────┼────────────────────────────────┐
        v                                v                                v
  mode=disabled                    mode=strict                      mode=async
  bypass (solo dev/test)     timeout + retry/backoff          salva come pending,
  + warning log              + circuit breaker                accoda job, esito differito
        │                          │                                  │
        │                     ┌────┴────┐                       ┌─────┴─────┐
        │                    ok        offline/timeout          job → worker Python
        │                     │            │                    (moderate_content)
        │                  next()    503 UNAVAILABLE            │
        │                (blocked:     (fallback)               │
        │                 422)                                 v
        │                                            applyModerationOutcome()
        │                                            published / hidden_pending_review
        v                                                        │
  ──────────────────────────────────────────────────────────────
        3. salvataggio DB (status: published | hidden_pending_review)
        4. notifiche/coda (saltate per contenuti in review)
```

**Modalità** (`AI_MODERATION_MODE`):
- `strict` (default in production): analisi sincrona; il contenuto segnalato è bloccato con `422 AI_MODERATION_BLOCKED`. Se il servizio è offline/timeout → `503 AI_MODERATION_UNAVAILABLE` (errore controllato, nessun crash).
- `async`: il contenuto è salvato come `hidden_pending_review`, accodato al worker (`moderate_content`) che ne aggiorna lo stato dopo l'esito (`published` / `hidden_pending_review`).
- `disabled` (default in development/test): bypass esplicito con warning nei log. In `production` viene ignorata e si torna a `strict`.

**Resilienza**: timeout per chiamata (non ritentato), retry esponenziale limitato per errori transitori (5xx/429, non 4xx), circuit breaker in-memory (dopo N errori consecutivi il circuito si apre per T ms e applica il fallback della modalità). Stato esposto in `/health/deep` e tramite metriche Prometheus.

### Variabili d'Ambiente AI

| Variabile | Descrizione | Default |
|-----------|-------------|----------|
| `PYTHON_SIDECAR_URL` | URL del servizio Python AI | `http://localhost:5000` |
| `INTERNAL_PYTHON_TOKEN` | Token interno inviato come header `x-internal-token` | — |
| `AI_MODERATION_MODE` | Modalità: `strict` \| `async` \| `disabled` | prod `strict` / dev-test `disabled` |
| `AI_MODERATION_TIMEOUT_MS` | Timeout per singola chiamata AI (ms) | `3000` |
| `AI_MODERATION_RETRIES` | Retry oltre il primo tentativo (solo 5xx/429) | `2` |
| `AI_MODERATION_BACKOFF_MS` | Backoff base del retry esponenziale (ms) | `250` |
| `AI_MODERATION_CIRCUIT_FAILURES` | Errori consecutivi prima di aprire il circuito | `5` |
| `AI_MODERATION_CIRCUIT_OPEN_MS` | Durata apertura circuito (ms) | `30000` |
| `AI_MODERATION_HEALTH_CACHE_MS` | TTL cache healthcheck sidecar (ms) | `30000` |
| `CYBERBULLY_THRESHOLD` | Soglia blocco contenuto tossico (0-1) | `0.85` |
| `NSFW_THRESHOLD` | Soglia blocco contenuto esplicito (0-1) | `0.85` |
| `SHADOW_SCORE_MIN` | Score minimo per visibilità normale | `0.30` |
| `ANTI_CARTELLO_WINDOW` | Finestra temporale analisi (minuti) | `60` |



## License

Questo progetto è distribuito sotto licenza MIT. Vedi il file `LICENSE` per maggiori dettagli.
