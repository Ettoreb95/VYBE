---
title: "001 — Architettura Monolitica Modulare"
status: "Accettata (V1.0); aggiornata in V1.1"
date: "V1.0: 2025-xx-xx; V1.1: 2026-03-17"
---

# Contesto
- Il backend è implementato come “monolite modulare” Node.js: un’unica codebase con boundary chiari per domini (auth, post, messaggistica, notifiche, ecc.).
- Il frontend è un’app React separata nello stesso repository.
- È presente un servizio Python leggero per traduzioni (batch/async) integrato via endpoint interni.
- La piattaforma gira su Docker Compose, con MongoDB, Redis e integrazione Prometheus/Grafana.

# Decisione (V1.0)
- Restare su un monolite modulare per massimizzare velocità di sviluppo e semplicità operativa.
- Definire boundary di dominio netti in cartelle/layer, evitando dipendenze circolari.
- Esporre API HTTP versionate e adottare code Redis/BullMQ per lavori asincroni.

# Conseguenze
- Deploy e rollback semplici: un unico artefatto backend.
- Minor overhead d’orchestrazione rispetto a microservizi.
- Rischio di degrado della manutenibilità se i confini modulari non vengono rispettati.

# Aggiornamento V1.1

