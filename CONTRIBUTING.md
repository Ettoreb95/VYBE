# CONTRIBUTING

Grazie per voler contribuire a VYBE! Segui queste linee guida per mantenere il flusso di lavoro ordinato e coerente.

## Git Flow
- Branch naming: `feature/xxx`, `fix/xxx`, `chore/xxx`, `docs/xxx`
- Commit convention (Conventional Commits):
  - `feat:` nuova funzionalità
  - `fix:` correzione bug
  - `chore:` manutenzione (deps, config)
  - `docs:` documentazione
  - `test:` aggiunta/modifica test
  - `refactor:` refactoring senza cambio funzionalità
- Workflow: crea branch da `main` → PR → CI deve passare → merge

## Setup Locale
```bash
cd backend && npm install && npm run dev
cd frontend && npm install && npm run dev
```

## Eseguire i Test
```bash
cd backend && npm test
cd frontend && npm test
```

## Pull Request
- Compila il template PR e spunta la checklist
- Mantieni PR piccole e focalizzate
- Collega issue con `Closes #<id>` quando applicabile
