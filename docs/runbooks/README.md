# VYBE — Runbook Operativo

## Contatti Emergenza
- Infrastruttura: Ettore (Telegram @ettore)
- VPS Provider: [provider] — support URL
- MongoDB Atlas (se usato): support URL

## Accessi Rapidi
| Servizio | URL | Note |
|---|---|---|
| Production | `https://vybe.app`  | main branch |
| Staging | `https://staging.vybe.app`  | develop branch |
| Grafana | `http://VPS_IP:3001`  | admin/vybe_admin |
| Prometheus | `http://VPS_IP:9090`  | interno |
| Meilisearch | `http://VPS_IP:7700`  | protetto da API key |

## Checklist Deploy
1. CI verde su main ✅
2. Health check staging OK ✅
3. Backup DB eseguito ✅
4. Deploy automatico via GitHub Actions ✅
5. Health check production OK ✅
6. Verifica Telegram alert ✅

