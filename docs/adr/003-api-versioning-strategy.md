---
title: "003 — Strategia di versionamento API"
status: "Accettata (V1.0); aggiornata in V1.1"
date: "V1.0: 2025-xx-xx; V1.1: 2026-03-17"
---

# Contesto
- Le API pubbliche servono app web e client futuri; sono descritte in swagger.yaml.
- Devono garantire compatibilità nel tempo e un percorso chiaro di deprecazione.

# Decisione (V1.0)
- Versioning “path-based”: prefisso `/api/v1/...`.
- Compatibilità retroattiva entro la stessa major; breaking changes richiedono nuova major (`/api/v2`).
- Deprecazioni annunciate in changelog e documentate.

# Conseguenze
- Semplicità di routing e di documentazione.
- Necessità di mantenere più versioni quando serve introdurre breaking changes.

# Aggiornamento V1.1

## Status aggiornato
- Introduzione header `Deprecation` e `Sunset` su endpoint deprecati quando possibile.
- Linee guida per evitare breaking: aggiungere campi opzionali, non rinominare né rimuovere campi esistenti.
- Pipeline CI verifica coerenza OpenAPI (swagger.yaml) con gli endpoint esistenti.

## Implicazioni per il team
- Aggiornare swagger.yaml ad ogni modifica di contratto; PR non approvate senza sync.
- Per modifiche rischiose, dietro feature flag lato backend e/o nuova versione endpoint.
- Documentare esempi di risposta e codici errore; mantenere compatibilità nell’ordine dei campi non richiesta ma raccomandata.

## Quando riconsiderare questa decisione
- Esigenza di versioning a livello di header (content negotiation) dettata da client legacy complessi.
- Crescita del numero di versioni attive che complica manutenzione o prestazioni.
- Adozione di API GraphQL o gRPC che richieda una strategia dedicata.

