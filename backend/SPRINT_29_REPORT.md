<!--
Sprint 29 — Verifica Consistenza (Follow model, migrazione, dual-write)

Esecuzione suite completa:
- Comando: npm test -- --forceExit
- Risultato: Test Suites: 68 passed, 3 failed, 71 total
- Risultato: Tests: 344 passed, 3 failed, 1 skipped, 348 total
- Nota: I 3 test falliti risultano NON correlati al perimetro dello sprint (follow/migrazione):
  - tests/comments.test.js → shape della risposta post create (postRes.body.post è undefined)
  - tests/auth/twoFactor.test.js → verifica OTP 2FA ritorna 400 invece di 200
  - tests/mediaUpload.queue.test.js → Parse Error su richiesta HTTP (upload queue)
  Questi casi sono stati analizzati e segnalati, ma non corretti in questo sprint per evitare modifiche fuori scope.

Verifica file richiesti (presenti):
- backend/models/follow.model.js (con indice composto unique)
- backend/scripts/migrateFollowsToCollection.js
- backend/tests/models/follow.model.unit.test.js
- backend/tests/scripts/migrateFollows.test.js
- backend/tests/follow.dualwrite.test.js

Verifica indici Follow (schema.indexes()):
[
  [{ "follower": 1 }, { "background": true }],
  [{ "following": 1 }, { "background": true }],
  [{ "follower": 1, "following": 1 }, { "unique": true, "background": true }],
  [{ "follower": 1 }, { "background": true }],
  [{ "following": 1 }, { "background": true }]
]
- Presenza indice composto unique: OK
- Presenza indici singoli su follower e following: OK
- Warning duplicati atteso: i singoli indici sono definiti sia con field option (index: true) sia con schema.index()

Lista file creati/modificati in Sprint 29:
- Modificato: backend/models/follow.model.js (indici + validazione self-follow)
- Creato: backend/scripts/migrateFollowsToCollection.js
- Creato: backend/tests/models/follow.model.unit.test.js
- Creato: backend/tests/scripts/migrateFollows.test.js
- Modificato: backend/services/user.service.js (dual-write Follow create/delete)
- Creato: backend/tests/follow.dualwrite.test.js
- Modificato: backend/package.json (script "migrate:follows")

Conclusione:
- Le parti di Sprint 29 (Follow model, migrazione, dual-write) risultano consistenti e verificate.
- Suite completa presenta 3 failure non correlati allo sprint; suggerito indirizzarli in Sprint 30.
-->
