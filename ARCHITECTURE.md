# VYBE Architecture Documentation

## 1. System Context Diagram

```mermaid
graph TD
    Browser[Browser / Client SPA]
    Backend[Backend API (Node.js/Express)]
    DB[(MongoDB)]
    Cloudinary[Cloudinary Media Storage]
    Socket[Socket.IO Server]

    Browser -- HTTPS (REST API) --> Backend
    Browser -- WebSocket (Realtime) --> Socket
    Backend -- Mongoose --> DB
    Backend -- SDK --> Cloudinary
    Socket -- Events --> Browser
```

## 2. Componenti del Sistema

| Componente | Path | Responsabilità | Tecnologia |
| :--- | :--- | :--- | :--- |
| **Backend Entry** | `backend/index.js` | Avvio server, connessione DB, error handling globale | Node.js, Express |
| **Socket Server** | `backend/socket.js` | Configurazione Express app + Socket.IO server, Auth middleware | Socket.IO, http |
| **Auth Controller** | `backend/controllers/auth.controllers.js` | Gestione registrazione, login, logout, getMe | bcryptjs, jwt |
| **User Controller** | `backend/controllers/user.controllers.js` | Gestione profilo, follow/unfollow, ricerca, settings | Mongoose |
| **Post Controller** | `backend/controllers/post.controllers.js` | Feed, creazione post, like, upload media | Multer, Cloudinary |
| **Frontend SPA** | `frontend/src/` | Interfaccia utente moderna, routing, stato | React, Vite, Redux |
| **Redux Store** | `frontend/src/redux/` | Gestione stato globale (auth, posts, users) | Redux Toolkit |
| **Legacy Frontend** | `root/` | Vecchie pagine HTML statiche (in dismissione) | HTML/CSS/JS Vanilla |

## 3. Flusso di Autenticazione

1.  **Sign Up / Sign In**: L'utente invia credenziali (POST `/api/auth/signup` o `/api/auth/signin`).
2.  **Validazione**: Il backend valida l'input (regex inline in controller).
3.  **JWT Creation**: Se valido, viene generato un JWT (payload: `{ userId }`, scadenza: 7 giorni).
4.  **Cookie Set**: Il JWT viene inviato al client in un cookie **httpOnly** chiamato `token`.
    *   `httpOnly: true` (inaccessibile via JS lato client)
    *   `secure: true` (in produzione)
    *   `sameSite: 'None'` (prod) o `'Lax'` (dev)
5.  **Protected Requests**: Le richieste successive includono automaticamente il cookie.
6.  **Middleware `isAuth`**:
    *   Legge `req.cookies.token`.
    *   Verifica firma con `JWT_SECRET`.
    *   Decodifica `userId` e lo attacca a `req.userId`.
    *   Se invalido/mancante → 401 Unauthorized.

## 4. Flusso Upload Media

1.  **Client**: Seleziona file (immagine/video).
2.  **Request**: POST `/api/posts/create` con `multipart/form-data`.
3.  **Multer Middleware**: Intercetta il file e lo salva temporaneamente in una cartella locale o buffer.
4.  **Cloudinary Upload**: Il controller invia il file a Cloudinary tramite SDK.
5.  **URL Retrieval**: Cloudinary restituisce URL sicuro (`https://res.cloudinary.com/...`).
6.  **DB Save**: L'URL viene salvato nel documento `Post` (campo `mediaUrl`).
7.  **Cleanup**: Il file temporaneo locale viene eliminato (se salvato su disco).

## 5. Flusso Realtime (Socket.IO)

1.  **Handshake**: Il client avvia connessione Socket.IO.
2.  **Auth Middleware (`io.use`)**:
    *   Tenta di leggere il cookie `token` dall'header dell'handshake.
    *   *Fallback*: Cerca token in `auth` object o query param.
    *   Verifica JWT → estrae `userId`.
3.  **Connection**: Se auth OK, il socket viene connesso.
4.  **User Mapping**:
    *   `userSocketMap` (Map): `userId` → `Set<socketId>`.
    *   Supporta multi-device (un utente può avere più tab/dispositivi aperti).
5.  **Events**:
    *   `getOnlineUsers`: Emesso alla connessione/disconnessione per aggiornare stato online.
    *   Il backend può emettere eventi specifici a `socketId` mirati recuperati dalla mappa.

## 6. Data Models (ERD)

```mermaid
erDiagram
    USER ||--o{ POST : "creates"
    USER ||--o{ COMMENT : "writes"
    USER ||--o{ USER : "follows"
    POST ||--o{ COMMENT : "has"
    POST ||--o{ USER : "liked by"

    USER {
        ObjectId _id
        String username
        String email
        String password
        String profileImage
        ObjectId[] followers
        ObjectId[] following
    }

    POST {
        ObjectId _id
        ObjectId author
        String content
        String mediaUrl
        ObjectId[] likes
        ObjectId[] comments
    }

    COMMENT {
        ObjectId _id
        ObjectId author
        ObjectId post
        String content
        String category
    }
```

## 7. Variabili d'Ambiente

### Backend (.env)

| Variabile | Descrizione | Esempio / Default |
| :--- | :--- | :--- |
| `PORT` | Porta server Express | `5001` |
| `MONGO_URI` | Stringa connessione MongoDB | `mongodb+srv://...` |
| `JWT_SECRET` | Chiave segreta firma token | `supersecretkey` |
| `NODE_ENV` | Ambiente (development/production) | `development` |
| `CORS_ORIGIN` | Domini frontend consentiti | `http://localhost:3000` |
| `CLOUDINARY_CLOUD_NAME` | Cloud Name Cloudinary | `...` |
| `CLOUDINARY_API_KEY` | API Key Cloudinary | `...` |
| `CLOUDINARY_API_SECRET` | API Secret Cloudinary | `...` |

### Frontend (.env)

| Variabile | Descrizione | Esempio |
| :--- | :--- | :--- |
| `VITE_API_URL` | Base URL API Backend | `http://localhost:5001` |

## 8. Architectural Decision Records (ADR)

*   **ADR-001: Auth via httpOnly Cookie vs localStorage**
    *   *Decisione*: Usare httpOnly Cookie.
    *   *Motivo*: Maggiore sicurezza contro attacchi XSS (il JS non può leggere il token).
    *   *Trade-off*: Richiede configurazione CORS/Credentials più attenta e gestione CSRF (mitigata da SameSite).

*   **ADR-002: Cloudinary vs Local Storage**
    *   *Decisione*: Cloudinary.
    *   *Motivo*: Scalabilità, CDN integrata, trasformazioni immagini on-the-fly, nessun carico su filesystem server.
    *   *Trade-off*: Dipendenza esterna, limiti tier gratuito.

*   **ADR-003: Mongoose Arrays per Followers/Likes**
    *   *Decisione*: Array di ObjectId nel documento.
    *   *Motivo*: Semplicità di implementazione per prototipazione rapida.
    *   *Nota*: Per scalabilità futura (milioni di follower), sarà necessario migrare a una collection `Follow` separata (pattern *Graph*).

*   **ADR-004: Frontend Monorepo Structure**
    *   *Decisione*: `frontend/` folder in root repo.
    *   *Motivo*: Semplicità di gestione codebase unificata durante la fase iniziale di sviluppo.

## 9. Stato Migrazione Legacy

Attualmente il repository ospita due versioni del frontend:

1.  **Legacy (Root)**: File HTML/JS sparsi nella root (`login.html`, `feed.html`, ecc.).
    *   *Stato*: **DEPRECATO**. Non ricevere nuove feature.
    *   *Piano*: Eliminazione completa una volta raggiunta la feature parity sulla SPA.

2.  **Modern SPA (`frontend/`)**: Applicazione React/Vite.
    *   *Stato*: **ATTIVO**. Target principale per tutto lo sviluppo.
    *   *Obiettivo*: Sostituire completamente la versione legacy.
