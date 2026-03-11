# CONTRIBUTING

Grazie per voler contribuire a VYBE! Segui queste linee guida per mantenere il flusso di lavoro ordinato e coerente.

## Git Flow
- Crea un branch dal lavoro corrente: `develop`
- Apri branch per funzionalità/attività: `feature/<slug-breve>`
- Per fix urgenti: `fix/<slug-breve>`
- Per attività di manutenzione: `chore/<slug-breve>`
- Per documentazione: `docs/<slug-breve>`
- Una volta completata la feature, apri una Pull Request verso `develop`
- I rilasci su `main` avvengono tramite merge da `develop` (taggati)

## Naming convention dei branch
- `feature/` nuove funzionalità
- `fix/` correzioni bug
- `chore/` manutenzione, refactor, aggiornamenti dipendenze
- `docs/` documentazione

Esempi:
- `feature/poll-voting-limit`
- `fix/login-cors-cookie`
- `chore/update-eslint-rules`
- `docs/add-architecture-overview`

## Commit convention
Adottiamo [Conventional Commits](https://www.conventionalcommits.org/):
- `feat:` nuova funzionalità (es. `feat: aggiunge filtro per topic`)
- `fix:` correzione bug (es. `fix: gestione token scaduto`)
- `chore:` manutenzione/refactor/build (es. `chore: aggiorna dipendenze`)
- `docs:` documentazione (es. `docs: istruzioni di setup`)

Scrivi messaggi chiari al presente, massimo 72 caratteri nell’oggetto quando possibile. Usa il body per dettagliare “perché” e note di migrazione.

## Esecuzione test e lint in locale
Prerequisiti: Node.js LTS (>=18), pnpm o npm, MongoDB disponibile per test backend.

Installazione dipendenze:
```bash
cd backend && npm ci
cd ../frontend && npm ci
```

Linting:
```bash
cd backend && npm run lint
cd ../frontend && npm run lint
```

Esecuzione test:
```bash
cd backend && npm test
cd ../frontend && npm test
```

Copertura (se configurata):
```bash
cd backend && npm run test:coverage
cd ../frontend && npm run coverage
```

Prima di aprire una PR verifica:
- ESLint verde su backend e frontend
- Tutti i test passano
- La coverage non è degradata
- L’endpoint di health check risponde correttamente
- Nessun secret o credenziale in chiaro

## Pull Request
- Compila il template PR e spunta la checklist
- Mantieni PR piccole e focalizzate
- Collega issue con `Closes #<id>` quando applicabile
