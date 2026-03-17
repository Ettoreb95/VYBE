# Pre-Launch Checklist VYBE

## Sicurezza
- [ ] Tutte le variabili .env settate su VPS (nessun default)
- [ ] VAPID keys generate e in .env
- [ ] MONGO_URI con autenticazione abilitata
- [ ] Redis protetto da password (requirepass in redis.conf)
- [ ] JWT_SECRET >= 64 caratteri random
- [ ] CORS origin impostato a dominio produzione (non *)
- [ ] Helmet CSP configurata per dominio produzione
- [ ] Rate limiting attivo su tutti gli endpoint critici
- [ ] Bot protection attiva
- [ ] Swagger disabilitato in produzione (NODE_ENV check)
- [ ] .env NON committato (verificare git log -- .env)

## Infrastruttura
- [ ] Docker healthchecks verdi su tutti i container
- [ ] Backup automatico schedulato (02:00 daily)
- [ ] Spazio disco VPS > 10GB liberi
- [ ] Nginx HTTPS attivo con certificato Let's Encrypt valido
- [ ] Redirect HTTP → HTTPS attivo
- [ ] CDN/cache headers su /uploads

## Monitoring
- [ ] Prometheus scraping backend OK
- [ ] Grafana dashboard accessibile
- [ ] Telegram bot configurato e testato
- [ ] Alert Telegram ricevuto su deploy test
- [ ] /health endpoint risponde 200
- [ ] /health/deep risponde senza degraded

## Testing
- [ ] npm test → 0 failed in backend
- [ ] npm run build → 0 errori in frontend
- [ ] ESLint → 0 errors in backend e frontend
- [ ] k6 load test eseguito su staging (p95 < 500ms)
- [ ] PWA installabile testata su Chrome mobile
- [ ] Push notification testata su dispositivo reale

## SEO & Performance
- [ ] robots.txt presente in frontend/public/
- [ ] sitemap.xml presente (se app pubblica)
- [ ] Bundle size entry chunk < 200KB gzip
- [ ] LCP < 2.5s su connessione 4G (Lighthouse)
- [ ] PWA score Lighthouse > 90

## Legal
- [ ] Privacy Policy pubblicata e linkata nel footer
- [ ] Termini e Condizioni pubblicati e linkati
- [ ] Cookie banner implementato (se necessario GDPR)
- [ ] SECURITY.md aggiornato con contatti reali

## DNS & Dominio
- [ ] A record → VPS IP
- [ ] CNAME www → dominio principale
- [ ] MX record configurato (se email transazionale)
- [ ] SPF/DKIM configurati per email

