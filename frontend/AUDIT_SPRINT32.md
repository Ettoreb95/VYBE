# Audit Feature Parity — Sprint 32

## File HTML Legacy trovati
```text
./frontend/index.html
./frontend/public/offline.html
./frontend/public/design-preview.html
```

## Route React esistenti (SPA)
```text
<Route path="/preview-thread/:postId" element={<ThreadDetail />} />
path="/"
path="/admin/*"
path="/contact"
path="/explore"
path="/favorites"
path="/feed/following"
path="/login"
path="/messages"
path="/notifications"
path="/preview-explore"
path="/preview-home"
path="/preview-thread"
path="/preview-thread/:postId"
path="/privacy"
path="/profile/:username"
path="/settings"
path="/signup"
path="/terms"
path="/thread/:postId"
path="/topics"
path="/topics/:topicId"
path="*"
path="analytics"
path="posts"
path="reports"
path="translations"
path="users"
```

## Route API Backend
```text
/
/:commentId
/:commentId/like
/:conversationId
/:conversationId/:messageId
/:conversationId/read
/:id
/:id/click
/:id/like
/:id/poll/vote
/:postId
/:threadId/hide
/:threadId/read
/:threadId/unhide
/2fa/confirm
/2fa/disable
/2fa/setup
/2fa/verify
/block/:targetId
/confirm-reset
/conversations/:userId
/false-positive
/favorites
/favorites/:postId
/follow/:id
/forgot-password
/ip/block
/ip/unblock
/logout
/logout-all
/logout-all-devices
/me
/me/delete-account
/mute/:targetId
/preview-link
/profile
/profile-image
/profile-picture
/refresh
/refresh-token
/report
/request-reset
/settings
/signin
/signup
/unfollow/:id
/verify-email
```

## GAP — Pagine mancanti nella SPA
- offline.html → percorso previsto: `/offline` → Nessuna route React corrispondente.
- design-preview.html → percorso previsto: `/design-preview` → Nessuna route React corrispondente. Esistono route di preview (`/preview-home`, `/preview-explore`, `/preview-thread`) ma non coprono esplicitamente questa pagina legacy.
- index.html → non applicabile (file root SPA Vite).

## Priorità implementazione
1. Offline Page (`/offline`) — fallback essenziale per resilienza/PWA.
2. Design Preview (`/design-preview`) — consolidare sotto le route di preview esistenti o creare route dedicata.

## Stima effort
- Bassa (solo routing/layout): 1 pagina
- Media (logica + API calls): 1 pagina
- Alta (componenti nuovi): 0 pagine

## Stato Finale Sprint 32
- /offline → ✅ Implementata + Vitest + Playwright
- /design-preview → ✅ Implementata + Vitest + Playwright
- Gap residuo: nessuno
- Feature parity: COMPLETATA
