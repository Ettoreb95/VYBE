# Frontend Performance Baseline
Data: 11 marzo 2026

## Bundle Size (baseline marzo 2026)
- Entry chunk: 166 KB
- Gzip stimato: 49.7 KB

## Come eseguire analisi
```bash
cd frontend && npm run analyze 
open stats.html 
```

## Target
- Entry chunk < 200KB gzip 
- No single chunk > 500KB 
