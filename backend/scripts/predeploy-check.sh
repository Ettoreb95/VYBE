#!/usr/bin/env bash
set -euo pipefail
echo "[Predeploy] Inizio controlli..."
echo "[Predeploy] Node: $(node -v)"
echo "[Predeploy] Controllo sintassi entrypoints"
node --check index.js
node --check app.js
echo "[Predeploy] Verifica file PM2 ed ecosystem"
test -f ecosystem.config.cjs || (echo "ecosystem.config.cjs mancante" && exit 1)
echo "[Predeploy] npm audit (prod deps)"
npm audit --omit=dev
echo "[Predeploy] OK"

