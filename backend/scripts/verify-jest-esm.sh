#!/bin/bash
# Uso: bash scripts/verify-jest-esm.sh

set -euo pipefail

echo "=== VERIFICA JEST ESM CONFIG ==="

# Check 1: NODE_OPTIONS
echo -n "[1] NODE_OPTIONS in package.json... "
if grep -q "experimental-vm-modules" package.json ; then
  echo "✅ OK"
else
  echo "❌ MANCANTE"
fi

# Check 2: jest.config esiste
echo -n "[2] jest.config presente... "
if [ -f "jest.config.cjs" ] || [ -f "jest.config.js" ]; then
  echo "✅ OK"
else
  echo "❌ MANCANTE"
fi

# Check 3: globalSetup è .cjs
echo -n "[3] globalSetup.cjs (CommonJS)... "
if [ -f "tests/globalSetup.cjs" ]; then
  echo "✅ OK"
else
  echo "❌ MANCANTE o non .cjs"
fi

# Check 4: nessun import da vitest nei test backend
echo -n "[4] Nessun import da 'vitest' in backend tests... "
COUNT=$(grep -R "from 'vitest'\\|require(['\\\"]vitest['\\\"])" tests/ --include="*.test.js" 2>/dev/null | wc -l | tr -d ' ')
if [ "$COUNT" -eq 0 ]; then
  echo "✅ OK"
else
  echo "❌ TROVATI $COUNT file — rimuovere import vitest"
fi

# Check 5: Jest si avvia
echo -n "[5] Jest avvio senza SyntaxError... "
if NODE_OPTIONS='--experimental-vm-modules' npx jest --listTests > /dev/null 2>&1 ; then
  echo "✅ OK"
else
  echo "❌ ERRORE — controlla jest.config"
fi

# Check 6: singolo test verde
echo -n "[6] Test smoke (health endpoint)... "
if NODE_OPTIONS='--experimental-vm-modules' npx jest --testPathPattern="health" --forceExit --silent > /dev/null 2>&1 ; then
  echo "✅ OK"
else
  echo "❌ FAIL — vedi dettagli con --verbose"
fi

echo ""
echo "Se tutti i check sono ✅ → esegui: npm test"

