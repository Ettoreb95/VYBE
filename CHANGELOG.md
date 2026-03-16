# Changelog
Tutte le modifiche notevoli a questo progetto sono documentate qui.
Formato: `https://keepachangelog.com/en/1.0.0/`

## [Unreleased]
### Added
- Utilità cursor-based: `backend/utils/cursorPagination.js` ora valida i cursori e ritorna errore esplicito (`INVALID_CURSOR`) senza crash.
- Discover: supporto a paginazione a pagina (`?page=`) oltre al cursore, mantenendo l’ordinamento per popolarità.

### Changed
- Upload: Multer confermato su disk storage con eliminazione file temporanei SEMPRE effettuata (successo o errore) per:
  - POST /api/v1/posts/create
  - PUT /api/v1/posts/profile-picture
  - POST /api/v1/users/profile-image
- Upload Cloudinary: uso di `upload_stream` con buffer per compatibilità test e minore coupling.
- Feed/ricerche/DM: confermata adozione della cursor pagination (feed principale, following, search, messages, followers/following).

### Removed
- Rimossi i file di test legacy sprint16–24; copertura mantenuta tramite suite per-dominio equivalenti.

### Fixed
- Discover pagination: allineata la logica con fallback `page/limit`.
- Suite test completa (`npm test`) verde.

## [Sprint +5] - 2026-03-15
### Added
- Cursor pagination implementata con supporto `cursor`/`nextCursor`.
  - Endpoint coinvolti:
    - GET /api/v1/posts/feed/following
    - GET /api/v1/posts/search
    - GET /api/v1/notifications
    - GET /api/v1/messages/:conversationId
    - GET /api/v1/posts/feed (variante profilo)

### Changed
- Multer: rafforzata la strategia `diskStorage` e cleanup file temp post-upload.
  - Endpoint interessati: POST /api/v1/posts/create, PUT /api/v1/posts/profile-picture, POST /api/v1/users/profile-image

### Removed
- Rimossi test legacy degli sprint precedenti.

### Changed
- Backend: sostituito yamljs (deprecato) con js-yaml; import ESM per swagger-ui-express; rimosso createRequire da app.js.
- Frontend: consolidato test runner su Vitest; rimossi Jest e Babel config; aggiornati script test (run/watch/coverage); migrati mock da jest.mock a vi.mock nelle suite più critiche.
- Root: aggiornato .gitignore con frontend/stats.html, frontend/dev-dist/, **/coverage/, **/.env.local e rimozione file già tracciati dal VCS.

### Security
- Eseguito `npm audit fix` in backend e frontend.
  - Backend: restano vulnerabilità alte su tar via @mapbox/node-pre-gyp (dip. transitive, richiede major update delle librerie a monte). Nessuna forzatura applicata.
  - Frontend: restano vulnerabilità su esbuild (richiede upgrade major di vite) e serialize-javascript via workbox/vite-plugin-pwa (richiede upgrade major). Non usato `--force`; da pianificare migrazione a vite più recente e vite-plugin-pwa compatibile.

## [0.9.0] - 2026-03-12
### Added
- Rate limiting avanzato con Redis sliding window (per-user + per-IP)
- Bot protection + honeypot middleware
- IP reputation blocklist con Redis
- Security headers audit + CSP esplicita
- Sharp image processing pipeline (WebP, resize, thumbnails)
- CDN-ready cache headers + ETag support
- BullMQ media queue asincrona (concurrency 3)
- Event tracking interno su MongoDB
- A/B testing framework con Redis variant assignment
- Analytics dashboard admin (DAU, signups, post creati)
- Backend i18n con i18next (it/en error messages)
- Frontend i18n audit + completamento traduzioni
- date-fns locale-aware formatting (date, numeri, relative time)
- MongoDB backup automatico giornaliero + rotation 7 giorni
- Redis backup con BGSAVE
- GitHub Actions backup workflow schedulato (02:00 daily)
- Runbook operativo completo (incidents, DR, pre-launch checklist)
- Telegram alert su backup success/failure

### Changed
- express-rate-limit → rate-limit-redis (sliding window)
- Upload avatar/post ora asincrono via BullMQ

## [0.8.0] - 2026-03-12
### Added
- Structured JSON logging con correlation ID
- requestLogger middleware (method, path, status, durationMs)
- Prometheus metrics endpoint /metrics
- prom-client: http_request_duration, http_requests_total, 
  websocket_connections_active, bullmq_jobs_total, cache_hits/misses
- Grafana + Prometheus stack (docker-compose.monitoring.yml)
- Telegram alerting per eventi critici (500 errors, health degraded)
- Meilisearch integration (users + posts full-text search)
- Search sync (indexUser, indexPost, removeFromIndex)
- GET /api/v1/search endpoint
- Trending hashtags con Redis Sorted Set (window 1h/24h)
- GET /api/v1/trending endpoint
- PWA con vite-plugin-pwa + service worker
- Workbox runtime caching (NetworkFirst API, CacheFirst images)
- usePWA hook + OfflineBanner component
- Web Push Notifications con VAPID keys
- frontend/src/utils/pushNotifications.js

## [0.4.0] - 2026-03-11
### Added
- Staging environment con deploy separato (develop → staging, main → production)
- Health check gates post-deploy con 5 retry
- Docker healthchecks per backend, MongoDB, Redis
- Bundle analysis con rollup-plugin-visualizer
- frontend/PERFORMANCE.md baseline documentata

## [0.3.0] - 2026-03-11
### Added
- Dependabot configurato (npm weekly + github-actions monthly)
- CodeQL SAST workflow (push/PR/weekly schedule)
- SECURITY.md con vulnerability disclosure policy
- Issue Templates (bug report, feature request)
- CONTRIBUTING.md con git flow e conventional commits

## [0.2.0] - 2026-03-10
### Added
- ESLint + Prettier configurati (backend + frontend)
- Husky pre-commit e pre-push hooks
- Coverage threshold 45/35/45/45 con test mirati
- Health check endpoints /health e /health/deep
- Health check gate nel deploy workflow
- Redis cache middleware con TTL configurabile
- Structured logger (backend/utils/logger.js)
- PropTypes su tutti i componenti React

### Fixed
- 263 errori ESLint risolti
- 448 warning ESLint risolti

## [0.1.0] - 2026-02-27
### Added
- Setup iniziale progetto VYBE social network
- Backend Node.js/Express con MongoDB e Redis
- Frontend React + Vite + Tailwind CSS
- Socket.io per real-time
- BullMQ per job queue
- 2FA con speakeasy
- Docker + docker-compose
- CI/CD con GitHub Actions
- Swagger API documentation
- Privacy Policy e Termini e Condizioni
