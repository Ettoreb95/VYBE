/**
 * Percorso e scrittura atomica dell'heartbeat del worker notifiche.
 *
 * Writer (`scripts/notificationWorker.js`) e lettore
 * (`scripts/notificationWorkerHealth.js`) devono risolvere lo STESSO percorso
 * finale. Il default è una directory dedicata sotto il controllo del servizio
 * (`<repo>/backend/var` in locale, `/app/backend/var` nel container, creata nel
 * Dockerfile con owner uid 1000), NON la directory temporanea condivisa: evita
 * file prevedibili in /tmp (CWE-377/378) e resta scrivibile dall'utente runtime
 * non-root e leggibile dall'healthcheck.
 *
 * Override espliciti (retrocompatibili):
 *   - WORKER_HEARTBEAT_PATH → percorso file completo
 *   - WORKER_HEARTBEAT_DIR  → directory (il file usa il nome canonico)
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const HEARTBEAT_FILENAME = 'notification-worker-heartbeat.json';
const DEFAULT_DIR_MODE = 0o750;
const DEFAULT_FILE_MODE = 0o640;

export function resolveHeartbeatDir() {
  if (process.env.WORKER_HEARTBEAT_DIR) return process.env.WORKER_HEARTBEAT_DIR;
  return path.resolve(__dirname, '..', 'var');
}

export function resolveHeartbeatPath() {
  if (process.env.WORKER_HEARTBEAT_PATH) return process.env.WORKER_HEARTBEAT_PATH;
  return path.join(resolveHeartbeatDir(), HEARTBEAT_FILENAME);
}

/**
 * Scrive `state` in modo atomico su `finalPath`.
 *
 * Scrive prima su un file temporaneo UNIVOCO nella stessa directory finale
 * (flag `wx` = creazione esclusiva, permessi minimi) e poi pubblica con un
 * `rename` atomico: i lettori non vedono mai un file parziale. In caso di
 * errore il temporaneo viene rimosso e l'heartbeat precedente resta invariato.
 * `wx` NON è applicato al file finale (il rename lo sostituisce).
 */
export function writeHeartbeatFile(finalPath, state, options = {}) {
  const { fsImpl = fs, fileMode = DEFAULT_FILE_MODE, dirMode = DEFAULT_DIR_MODE } = options;
  const dir = path.dirname(finalPath);
  fsImpl.mkdirSync(dir, { recursive: true, mode: dirMode });

  const unique = crypto.randomBytes(8).toString('hex');
  const tmpPath = path.join(dir, `.${path.basename(finalPath)}.${process.pid}.${unique}.tmp`);

  let created = false;
  try {
    fsImpl.writeFileSync(tmpPath, JSON.stringify(state), { flag: 'wx', mode: fileMode });
    created = true;
    // `mode` è mascherato dall'umask del processo (es. umask 0o077 → 0o600), quindi
    // non è sufficiente a garantire i permessi minimi attesi dai lettori. Il chmod
    // esplicito li rende deterministici (0o640) a prescindere dall'umask; il rename
    // li conserva sul file finale. Best-effort: alcuni filesystem non supportano chmod.
    try {
      fsImpl.chmodSync(tmpPath, fileMode);
    } catch {
      // ignore: i permessi restano quelli applicati alla creazione
    }
    fsImpl.renameSync(tmpPath, finalPath);
  } catch (error) {
    // Rimuove il temporaneo SOLO se questa chiamata l'ha effettivamente creato.
    // Se writeFileSync fallisce (es. EEXIST su un nome già presente) non va
    // cancellato alcun file e l'heartbeat precedente resta intatto.
    if (created) {
      try {
        fsImpl.unlinkSync(tmpPath);
      } catch {
        // temporaneo già rimosso o non cancellabile: nessuna azione
      }
    }
    throw error;
  }
}
