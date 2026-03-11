# PERFORMANCE Baseline (Frontend)

Questa baseline fotografa la dimensione del bundle alla data corrente usando `rollup-plugin-visualizer` con `vite build --mode analyze`.

## Comando usato
- `npm run analyze` (genera `dist/` e `stats.html` nella root del progetto frontend)

## Risultati principali
- Entry chunk principale: `dist/assets/index-*.js`
  - Dimensione: 169.03 kB (gzip: 50.69 kB)
- Vendor principali:
  - `react-vendor-*.js`: 157.39 kB (gzip: 51.55 kB)
  - `redux-vendor-*.js`: 36.00 kB (gzip: 13.47 kB)
  - `ui-vendor-*.js`: 43.46 kB (gzip: 12.03 kB)
- CSS:
  - `dist/assets/index-*.css`: 52.45 kB (gzip: 9.39 kB)

Per l’analisi completa, apri `frontend/stats.html` in un browser.

## Come aggiornare la baseline
- Eseguire: `npm run analyze`
- Annotare la dimensione di `dist/assets/index-*.js` (non minificata e gzip).
- Aggiornare i valori sopra riportati.
