#!/usr/bin/env node
const { execSync } = require('child_process');
const { writeFileSync } = require('fs');

const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const CYAN = '\x1b[36m';
const RESET = '\x1b[0m';

const SUITES = [
  { label: 'S13 - Auth Hardening', file: 'sprint13' },
  { label: 'S14 - Privacy GDPR', file: 'sprint14' },
  { label: 'S15 - Encryption E2E', file: 'sprint15' },
  { label: 'S16 - Anti-Cartello + AI', file: 'sprint16' },
  { label: 'S17 - Moderation', file: 'sprint17' },
  { label: 'S18 - Translation', file: 'sprint18' },
  { label: 'S19 - Deploy Ready', file: 'sprint19' },
  { label: 'S20 - Onboarding Retention', file: 'sprint20' },
  { label: 'S21 - Monetization', file: 'sprint21' },
  { label: 'S22 - Analytics Ads', file: 'sprint22' },
  { label: 'S23 - Community Features', file: 'sprint23' },
  { label: 'S24 - Mobile API', file: 'sprint24' },
];

const results = [];
const startTime = Date.now();

for (const suite of SUITES) {
  const cmd = `SPRINT_MODE=true NODE_ENV=test node --experimental-vm-modules node_modules/.bin/jest tests/${suite.file}.test.js --forceExit --passWithNoTests 2>&1`;
  const start = Date.now();
  try {
    execSync(cmd, { stdio: 'pipe', cwd: process.cwd() });
    results.push({ ...suite, status: 'PASS', duration: Date.now() - start, icon: '✅' });
  } catch (e) {
    const out = (e.stdout?.toString() || e.stderr?.toString() || '').toString();
    const failed = out.match(/(\d+)\s+failed/)?.[1] || '?';
    const passed = out.match(/(\d+)\s+passed/)?.[1] || '0';
    results.push({
      ...suite,
      status: 'FAIL',
      icon: '❌',
      duration: Date.now() - start,
      failed,
      passed,
      detail: out.split('\n').filter((l) => l.includes('●')).slice(0, 5).join('\n'),
    });
  }
}

const totalMs = Date.now() - startTime;
const passedCount = results.filter((r) => r.status === 'PASS').length;
const failedCount = results.length - passedCount;

console.log('\n╔══════════════════════════════════════════════╗');
console.log('║         VYBE SPRINT TEST REPORT              ║');
console.log('╠══════════════════════════════════════════════╣');
results.forEach((r) => {
  const dur = `${(r.duration / 1000).toFixed(1)}s`;
  const info = r.status === 'FAIL' ? ` (${r.failed} fail, ${r.passed} pass)` : '';
  const color = r.status === 'PASS' ? GREEN : RED;
  console.log(`║ ${color}${r.icon} ${r.label.padEnd(28)} ${dur.padStart(6)}${info}${RESET}`);
  if (r.detail) console.log(`║   └─ ${CYAN}${r.detail.slice(0, 60)}${RESET}`);
});
console.log('╠══════════════════════════════════════════════╣');
console.log(
  `║ Risultato: ${passedCount}/${results.length} suite  |  ${(totalMs / 1000).toFixed(1)}s totali`.padEnd(
    46,
  ) + '║',
);
console.log(
  `║ ${
    passedCount === results.length
      ? '🟢 TUTTO OK — PRONTO PER DEPLOY'
      : `🔴 ${failedCount} SUITE DA CORREGGERE`
  }`.padEnd(46) + '║',
);
console.log('╚══════════════════════════════════════════════╝\n');

const reportPath = 'sprint-test-report.json';
writeFileSync(
  reportPath,
  JSON.stringify(
    {
      timestamp: new Date().toISOString(),
      passed: passedCount,
      total: results.length,
      results,
    },
    null,
    2,
  ),
);
console.log(`📄 Report salvato in ${reportPath}\n`);

if (failedCount > 0) process.exit(1);
