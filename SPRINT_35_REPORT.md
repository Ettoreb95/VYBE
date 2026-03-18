# Sprint 35 — Likes Migration
**Data:** 2026-03-18  
**Status:** COMPLETATO ✅

## Architettura
- Prima: Post.likes = [ObjectId] (array embedded)
- Dopo: Like collection { liker, post, createdAt } — singola fonte di verità

## Implementazione
- Like model: backend/models/like.model.js
- Index composto unique: { liker, post }
- Virtual likesCount su Post: ref Like collection
- Script migrazione: backend/scripts/migrateLikesToCollection.js
- Dual-write: like/unlike scrivono su entrambi (transitorio)
- Cutover: post.model.js senza array likes

## Consistenza schema
- Follow collection: ✅ Sprint 29-30
- Like collection: ✅ Sprint 35
- Array rimasti (volume piccolo): blockedUsers, mutedUsers

## Test Results
- Backend: 374/375 passed (1 skipped), 78/78 suite PASS
- Frontend: 115/115 passed

## Prossimo Sprint
Sprint 36 — Observability & SLO Hardening
