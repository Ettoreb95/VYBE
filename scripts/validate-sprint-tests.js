#!/usr/bin/env node
// scripts/validate-sprint-tests.js
// Esegui: node scripts/validate-sprint-tests.js

/* eslint-disable no-console */
const { existsSync, readFileSync } = require('fs');
const { resolve } = require('path');

const ROOT = resolve(process.cwd(), 'backend');
const SCRIPTS = resolve(process.cwd(), 'scripts');

const checks = [];

// ── Verifica file test creati ──
const sprintFiles = [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24].map((n) => ({
  label: `sprint${n}.test.js`,
  path: `${ROOT}/tests/sprint${n}.test.js`,
}));

sprintFiles.forEach((f) => {
  const exists = existsSync(f.path);
  checks.push({
    label: `File ${f.label}`,
    ok: exists,
    detail: exists ? '' : `Mancante: ${f.path}`,
  });

  if (exists) {
    const content = readFileSync(f.path, 'utf8');
    // Verifica struttura base
    const hasDescribe = content.includes('describe(');
    const hasImport = content.includes('import ') || content.includes('require(');
    checks.push({
      label: `${f.label} ha describe()`,
      ok: hasDescribe,
      detail: hasDescribe ? '' : 'Manca blocco describe()',
    });
    checks.push({
      label: `${f.label} ha imports`,
      ok: hasImport,
      detail: hasImport ? '' : 'Mancano import statements',
    });
  }
});

// ── Verifica sprintHelpers.js ──
const helpersPath = `${ROOT}/tests/sprintHelpers.js`;
const helpersOk = existsSync(helpersPath);
checks.push({ label: 'sprintHelpers.js', ok: helpersOk, detail: helpersOk ? '' : `Mancante: ${helpersPath}` });
if (helpersOk) {
  const content = readFileSync(helpersPath, 'utf8');
  ['getAuthSession', 'createUserWithPlan', 'seedActiveAd', 'seedOffensiveTerms'].forEach((fn) =>
    checks.push({
      label: `sprintHelpers.js esporta ${fn}`,
      ok: content.includes(fn),
      detail: content.includes(fn) ? '' : `Funzione non trovata: ${fn}`,
    }),
  );
}

// ── Verifica master runner ──
const runnerPath = `${SCRIPTS}/test-all-sprints.js`;
checks.push({ label: 'scripts/test-all-sprints.js', ok: existsSync(runnerPath), detail: existsSync(runnerPath) ? '' : `Mancante: ${runnerPath}` });

// ── Verifica setup.js aggiornato ──
const setupPath = `${ROOT}/tests/setup.js`;
if (existsSync(setupPath)) {
  const content = readFileSync(setupPath, 'utf8');
  const hasSprintEnvs = content.includes('JWT_ACCESS_SECRET');
  checks.push({
    label: 'setup.js aggiornato con env sprint',
    ok: hasSprintEnvs,
    detail: hasSprintEnvs ? '' : 'Mancano env vars sprint in setup.js (es. JWT_ACCESS_SECRET)',
  });
} else {
  checks.push({ label: 'setup.js esiste', ok: false, detail: `Mancante: ${setupPath}` });
}

// ── Output report ──
console.log('\n══════════════════════════════════════════');
console.log('   VALIDAZIONE FILE TEST SPRINT 13-24');
console.log('══════════════════════════════════════════');

const passed = checks.filter((c) => c.ok).length;
const failed = checks.filter((c) => !c.ok);

checks.forEach((c) => {
  console.log(`${c.ok ? '✅' : '❌'} ${c.label}${c.detail ? ' → ' + c.detail : ''}`);
});

console.log('──────────────────────────────────────────');
console.log(`Risultato: ${passed}/${checks.length} check OK`);

if (failed.length > 0) {
  console.log('\n🔧 AZIONI RICHIESTE:');
  const needFiles = failed.some((f) => String(f.detail || '').includes('/tests/sprint'));
  const needDescribe = failed.some((f) => String(f.label || '').includes('ha describe()'));
  const needImports = failed.some((f) => String(f.label || '').includes('ha imports'));
  const needHelpers = failed.some((f) => String(f.label || '').startsWith('sprintHelpers.js'));
  const needRunner = failed.some((f) => String(f.label || '') === 'scripts/test-all-sprints.js');
  const needSetup = failed.some((f) => String(f.label || '').includes('setup.js aggiornato'));

  if (needFiles) console.log('- Crea i file mancanti in backend/tests/ per gli sprint 13-24');
  if (needDescribe) console.log('- Assicurati che ogni file contenga almeno un blocco describe()');
  if (needImports) console.log('- Aggiungi gli import necessari all\'inizio dei test');
  if (needHelpers) console.log('- Verifica che sprintHelpers.js esponga le funzioni richieste');
  if (needRunner) console.log('- Aggiungi scripts/test-all-sprints.js (runner delle suite)');
  if (needSetup) console.log('- Aggiorna backend/tests/setup.js con JWT_ACCESS_SECRET (e REFRESH)');

  process.exit(1);
} else {
  console.log('🟢 Tutti i prerequisiti dei test sprint risultano presenti.');
}

