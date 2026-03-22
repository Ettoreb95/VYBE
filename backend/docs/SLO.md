# VYBE — Service Level Objectives

## SLO Definiti

| Metrica            | Target     | Alert Threshold  | Severity |
| ------------------ | ---------- | ---------------- | -------- |
| API p99 latency    | < 500ms    | > 500ms per 5min | warning  |
| Error rate (5xx)   | < 1%       | > 1% per 5min    | critical |
| Uptime             | > 99.5%    | down > 1min      | critical |
| Python queue depth | < 100 jobs | > 100 per 2min   | warning  |
| Redis memory       | < 80%      | > 80% per 5min   | warning  |
| MongoDB conn pool  | < 80%      | > 80% per 5min   | warning  |

## Misurazione

- Tool: Prometheus + Grafana
- Retention: 15 giorni (default Prometheus)
- Dashboard: Grafana VYBE Overview

## Error Budget

- Uptime 99.5% = max 3.6 ore/mese di downtime
- Latency budget: p99 < 500ms su 95% delle finestre 5min

VINCOLI:

- Non modificare codice backend
- Solo configurazione infrastructure
