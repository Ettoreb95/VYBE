#!/usr/bin/env node
/**
 * Healthcheck del processo worker notifiche.
 *
 * Verifica lo stato del worker (non fa ping all'API): legge l'heartbeat scritto
 * da `scripts/notificationWorker.js` e fallisce se
 *  - il file non è leggibile o non è aggiornato (event loop bloccato / processo morto),
 *  - il worker non ha MongoDB connesso,
 *  - il worker non raggiunge Redis.
 *
 * Exit code 0 = healthy, 1 = unhealthy.
 */
import fs from 'node:fs';

import { resolveHeartbeatPath } from '../utils/workerHeartbeat.js';

// Stesso percorso finale usato dal writer `scripts/notificationWorker.js`.
const HEARTBEAT_PATH = resolveHeartbeatPath();
const MAX_AGE_MS = Number(process.env.WORKER_HEARTBEAT_MAX_AGE_MS || 45000);

function fail(reason) {
  console.error(`[notification-worker-health] UNHEALTHY: ${reason}`);
  process.exit(1);
}

let state;
try {
  state = JSON.parse(fs.readFileSync(HEARTBEAT_PATH, 'utf8'));
} catch (error) {
  fail(`heartbeat non leggibile (${HEARTBEAT_PATH}): ${error?.message || error}`);
}

const age = Date.now() - Number(state?.ts || 0);
if (!Number.isFinite(age) || age < 0 || age > MAX_AGE_MS) {
  fail(`heartbeat non aggiornato (age=${age}ms, max=${MAX_AGE_MS}ms)`);
}
if (state.mongoReady !== true) fail('MongoDB non connesso nel processo worker');
if (state.redisReady !== true) fail('Redis non raggiungibile dal processo worker');

console.log(
  `[notification-worker-health] HEALTHY pid=${state.pid} age=${age}ms lastJobAt=${state.lastJobAt ?? 'n/a'}`,
);
