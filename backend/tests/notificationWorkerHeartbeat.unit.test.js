/**
 * @jest-environment node
 *
 * Verifica il fix dell'alert CodeQL #72 (js/insecure-temporary-file,
 * CWE-377/378) sul file heartbeat del worker notifiche:
 *  - il percorso finale è risolto dallo stesso modulo per writer e lettore;
 *  - la scrittura è atomica (temporaneo esclusivo + rename);
 *  - il file finale NON è creato con flag `wx` (aggiornamenti ripetuti ok);
 *  - i permessi del file sono i minimi attesi (0o640);
 *  - se scrittura o pubblicazione falliscono, l'heartbeat precedente resta
 *    leggibile e non rimangono file temporanei.
 */
import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  resolveHeartbeatDir,
  resolveHeartbeatPath,
  writeHeartbeatFile,
} from '../utils/workerHeartbeat.js';

const HEARTBEAT_FILENAME = 'notification-worker-heartbeat.json';

describe('workerHeartbeat — percorso condiviso e scrittura atomica (#72)', () => {
  let baseDir;
  let dir;
  let finalPath;
  let savedPath;
  let savedDir;

  beforeEach(() => {
    // baseDir pre-esistente; `dir` (la "var" del servizio) NO: la crea il modulo.
    baseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vybe-hb-test-'));
    dir = path.join(baseDir, 'var');
    finalPath = path.join(dir, HEARTBEAT_FILENAME);

    savedPath = process.env.WORKER_HEARTBEAT_PATH;
    savedDir = process.env.WORKER_HEARTBEAT_DIR;
    delete process.env.WORKER_HEARTBEAT_PATH;
    delete process.env.WORKER_HEARTBEAT_DIR;
  });

  afterEach(() => {
    if (savedPath === undefined) delete process.env.WORKER_HEARTBEAT_PATH;
    else process.env.WORKER_HEARTBEAT_PATH = savedPath;
    if (savedDir === undefined) delete process.env.WORKER_HEARTBEAT_DIR;
    else process.env.WORKER_HEARTBEAT_DIR = savedDir;

    fs.rmSync(baseDir, { recursive: true, force: true });
  });

  it('risolve lo stesso percorso finale per writer e lettore, con override da env', () => {
    // Default: directory dedicata sotto il controllo del servizio.
    const defaultPath = resolveHeartbeatPath();
    expect(path.basename(defaultPath)).toBe(HEARTBEAT_FILENAME);
    expect(path.dirname(defaultPath)).toBe(resolveHeartbeatDir());

    // WORKER_HEARTBEAT_DIR → il file usa il nome canonico.
    process.env.WORKER_HEARTBEAT_DIR = dir;
    expect(resolveHeartbeatPath()).toBe(path.join(dir, HEARTBEAT_FILENAME));

    // WORKER_HEARTBEAT_PATH → percorso file esplicito (precede la dir).
    process.env.WORKER_HEARTBEAT_PATH = finalPath;
    expect(resolveHeartbeatPath()).toBe(finalPath);
  });

  it('due aggiornamenti consecutivi riescono sullo stesso percorso', () => {
    const first = {
      ts: Date.now(),
      pid: 111,
      name: 'notification-worker',
      mongoReady: true,
      redisReady: true,
    };
    const second = {
      ts: Date.now() + 1,
      pid: 111,
      name: 'notification-worker',
      mongoReady: true,
      redisReady: true,
    };

    writeHeartbeatFile(finalPath, first);
    // Il secondo write NON deve fallire: `wx` è applicato solo al temporaneo,
    // il file finale viene sostituito con rename.
    expect(() => writeHeartbeatFile(finalPath, second)).not.toThrow();

    const read = JSON.parse(fs.readFileSync(finalPath, 'utf8'));
    expect(read).toEqual(second);

    // Nessun temporaneo residuo: solo il file finale.
    expect(fs.readdirSync(dir)).toEqual([HEARTBEAT_FILENAME]);
  });

  it('il lettore vede il JSON aggiornato e i permessi attesi (file 0o640, dir 0o750)', () => {
    const state = {
      ts: Date.now(),
      pid: 222,
      name: 'notification-worker',
      nodeEnv: 'test',
      mongoReady: true,
      redisReady: true,
      workerClosing: false,
      lastJobAt: null,
      shuttingDown: false,
    };
    writeHeartbeatFile(finalPath, state);

    // Lettura identica a scripts/notificationWorkerHealth.js.
    const read = JSON.parse(fs.readFileSync(finalPath, 'utf8'));
    expect(read).toEqual(state);

    expect(fs.statSync(finalPath).mode & 0o777).toBe(0o640);
    // La directory è creata dal modulo con mode 0o750 (meno l'umask del processo).
    const umask = process.umask();
    expect(fs.statSync(dir).mode & 0o777).toBe(0o750 & ~umask);
  });

  it("se la scrittura del temporaneo fallisce, l'heartbeat precedente resta leggibile e nessun temporaneo residuo", () => {
    const previous = {
      ts: Date.now(),
      pid: 333,
      name: 'notification-worker',
      mongoReady: true,
      redisReady: true,
    };
    writeHeartbeatFile(finalPath, previous);
    const before = fs.readFileSync(finalPath, 'utf8');

    const failingFs = {
      mkdirSync: fs.mkdirSync.bind(fs),
      writeFileSync: () => {
        throw new Error('simulazione errore scrittura temporaneo');
      },
      chmodSync: fs.chmodSync.bind(fs),
      renameSync: fs.renameSync.bind(fs),
      unlinkSync: fs.unlinkSync.bind(fs),
    };

    expect(() =>
      writeHeartbeatFile(finalPath, { ts: Date.now() + 999, pid: 333 }, { fsImpl: failingFs }),
    ).toThrow(/simulazione errore scrittura/);

    expect(fs.readFileSync(finalPath, 'utf8')).toBe(before);
    expect(fs.readdirSync(dir)).toEqual([HEARTBEAT_FILENAME]);
  });

  it("se la pubblicazione (rename) fallisce, l'heartbeat precedente resta e il temporaneo è rimosso", () => {
    const previous = {
      ts: Date.now(),
      pid: 444,
      name: 'notification-worker',
      mongoReady: true,
      redisReady: true,
    };
    writeHeartbeatFile(finalPath, previous);
    const before = fs.readFileSync(finalPath, 'utf8');

    const failingFs = {
      mkdirSync: fs.mkdirSync.bind(fs),
      writeFileSync: fs.writeFileSync.bind(fs),
      chmodSync: fs.chmodSync.bind(fs),
      renameSync: () => {
        throw new Error('simulazione errore rename');
      },
      unlinkSync: fs.unlinkSync.bind(fs),
    };

    expect(() =>
      writeHeartbeatFile(finalPath, { ts: Date.now() + 1, pid: 444 }, { fsImpl: failingFs }),
    ).toThrow(/simulazione errore rename/);

    expect(fs.readFileSync(finalPath, 'utf8')).toBe(before);
    // Il temporaneo è stato creato durante il tentativo ma poi rimosso: nessun residuo.
    expect(fs.readdirSync(dir)).toEqual([HEARTBEAT_FILENAME]);
  });

  it("con un temporaneo preesistente EEXIST viene propagato, il preesistente non viene cancellato e l'heartbeat resta intatto", () => {
    const previous = {
      ts: Date.now(),
      pid: 555,
      name: 'notification-worker',
      mongoReady: true,
      redisReady: true,
    };
    writeHeartbeatFile(finalPath, previous);
    const before = fs.readFileSync(finalPath, 'utf8');

    let capturedTmpPath;
    const eexistFs = {
      mkdirSync: fs.mkdirSync.bind(fs),
      writeFileSync: (p) => {
        capturedTmpPath = p;
        // Rappresenta un temporaneo GIÀ presente sul filesystem col nome esclusivo.
        fs.writeFileSync(p, 'PREEXISTING-TEMP', { flag: 'w' });
        const err = new Error(`EEXIST: file already exists, open '${p}'`);
        err.code = 'EEXIST';
        throw err;
      },
      chmodSync: fs.chmodSync.bind(fs),
      renameSync: fs.renameSync.bind(fs),
      unlinkSync: fs.unlinkSync.bind(fs),
    };

    expect(() =>
      writeHeartbeatFile(finalPath, { ts: Date.now() + 1, pid: 555 }, { fsImpl: eexistFs }),
    ).toThrow(/EEXIST/);

    // Il temporaneo preesistente NON è stato cancellato (created=false → nessun unlink).
    expect(capturedTmpPath).toBeTruthy();
    expect(fs.existsSync(capturedTmpPath)).toBe(true);
    expect(fs.readFileSync(capturedTmpPath, 'utf8')).toBe('PREEXISTING-TEMP');

    // L'heartbeat precedente resta intatto.
    expect(fs.readFileSync(finalPath, 'utf8')).toBe(before);
  });
});
