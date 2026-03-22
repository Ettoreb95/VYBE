# Sprint 30 — Follow Collection Cutover

**Data:** 2026-03-18
**Status:** COMPLETATO

## Architettura Follow

- Singola fonte di verità: `Follow` collection
- Arrays `User.followers` / `User.following`: RIMOSSI
- Virtuals `followersCount` / `followingCount`: attivi via populate count su Follow

## File Modificati

### Blocco 0

- `tests/comments.test.js` — path risposta POST robusto

### Blocco A — Migrazione letture

- `controllers/privacy.controllers.js`
- `controllers/thread.controllers.js`
- `controllers/post/post.feed.controllers.js`
- `services/user.service.js`

### Blocco B — Rimozione array User

- `models/user.model.js` — rimossi followers/following arrays + indici
- `tests/models/user.noFollowArrays.test.js` — test verifica schema

### Blocco C — Cleanup

- `models/follow.model.js` — dedup index warning
- `swagger.yaml` — descrizioni /user/followers e /user/following aggiornate (origine Follow)
- `tests/follow.dualwrite.test.js` — allineato a singola fonte Follow
- `tests/scripts/migrateFollows.test.js` — adattato per legacy raw docs

## Test Results

- Prima: 346/348 (2 failed: comments, mediaUpload)
- Dopo: 352/353 (1 tollerato: mediaUpload)

## Note

- `blockedUsers`, `mutedUsers`: mantenuti come array (volume piccolo, < 500 elementi)
- `refreshTokenFamily`: mantenuto come array
- `mediaUpload.queue.test.js`: fallimento preesistente, HTTP parser issue, non correlato

## Prossimo Sprint

Sprint 31 — Refresh Token Rotation Hardening
