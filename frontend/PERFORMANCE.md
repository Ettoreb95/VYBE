# Frontend Performance & Centralized Services
Data: 17 maggio 2026

## Sintesi modifiche
- Ridotta la dimensione del precache PWA limitando gli asset “app shell” (Workbox InjectManifest).
- Reso lazy il caricamento di `socket.io-client` (import dinamico) per evitare costi su percorsi non autenticati.
- Rimossi riferimenti runtime a `process.env.*` nel frontend (sostituiti con `import.meta.env.*`) per evitare overhead e comportamenti non deterministici.
- Centralizzata la gestione dei servizi core in `src/services.js` e resa configurabile la strategia di prefetch i18n tramite `config.i18nPrefetch`.

## Benchmark (ripetibile)
### Build
```bash
cd frontend
npm run build
```

### Entry bytes (asset referenziati da index.html)
```bash
cd frontend
node -e "const fs=require('fs');const path=require('path');const html=fs.readFileSync('dist/index.html','utf8');const re=/\\\"\\/(assets\\/[^\\\"']+\\.(js|css))\\\"/g;let m;const files=new Set();while((m=re.exec(html)))files.add(m[1]);let total=0,js=0,css=0;for(const f of files){const p=path.join('dist',f);const s=fs.statSync(p).size;total+=s;if(f.endsWith('.js'))js+=s;else css+=s;}console.log({entryFiles:[...files],entryTotalBytes:total,entryJsBytes:js,entryCssBytes:css});"
```

### Analisi bundle (treemap)
```bash
cd frontend
npm run analyze
open stats.html
```

## Risultati (prima/dopo)
### Baseline (prima delle modifiche di questa ottimizzazione)
- `npm run build`: 6.59s
- Entry JS bytes: 425,284
- PWA precache: 58 entries (1,215.05 KiB)

### Dopo (stato attuale)
- `npm run build`: 6.65s
- Entry JS bytes: 383,808
- PWA precache: 15 entries (473.43 KiB)

### Miglioramento verificato (>= 40%)
- PWA precache size: 1,215.05 KiB → 473.43 KiB (−61.0%)

## Gestione centralizzata (frontend)
### Punto unico servizi
- [services.js](file:///Users/ettore/Desktop/OFFICINA/VYBE/frontend/src/services.js)
  - `config`: feature/config flags runtime
  - `monitoring`: entrypoint unico per monitoring
  - `api.*()`: loader lazy (dynamic import) dei moduli API per evitare dipendenze distribuite e facilitare bootstrap/feature gating

### i18n prefetch via config
- `config.i18nPrefetch`:
  - `none`/`off`/`false`: disabilita il prefetch
  - `recent` (default): prefetch di lingua corrente + fallback + “recenti” (max 3)
  - `all`: prefetch di tutte le lingue supportate (sempre soggetto al gating rete: Save-Data/2g)

## Target (aggiornati)
- Precache PWA < 600 KiB per ridurre tempo di install e consumo storage iniziale
- Entry chunk: mantenere sotto controllo con code-splitting (route + servizi non necessari subito)
- Nessun chunk singolo > 500KB
