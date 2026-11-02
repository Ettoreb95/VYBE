/* ===========================================================================
 * QA — Misura HTTP isolata per il Sotto-task 6 (latenza Redis-down).
 *
 * Misura SEPARATAMENTE, contro un backend QA reale:
 *   1. la latenza della RISPOSTA HTTP di follow / like / commento;
 *   2. il tempo fino alla PERSISTENZA della notifica (poll su
 *      GET /api/v1/notifications del destinatario).
 *
 * Non stampe segreti. Non modifica il repository. Nessun bypass: usa i
 * percorsi reali del prodotto (signup/signin, onboarding topic, publish).
 *
 * Prerequisiti: backend QA raggiungibile su LATENCY_BASE e (per la variante
 * Redis-up) un notification worker attivo sullo stesso MONGO_URI/Redis.
 *
 * Uso:
 *   LATENCY_BASE=http://127.0.0.1:5011 LATENCY_RUN=up   node scripts/qa-latency-http-redisdown.mjs
 *   LATENCY_BASE=http://127.0.0.1:5011 LATENCY_RUN=down node scripts/qa-latency-http-redisdown.mjs
 *
 * Exit: 0 = misura completata, 4 = errore imprevisto.
 * ========================================================================= */
import { request } from '@playwright/test';

const BASE = process.env.LATENCY_BASE || 'http://127.0.0.1:5011';
const RUN = (process.env.LATENCY_RUN || 'up').toLowerCase();
const TAG = process.env.LATENCY_TAG || `${Date.now()}`;
const PERSIST_TIMEOUT_MS = Number(process.env.LATENCY_PERSIST_TIMEOUT_MS || 20000);
// Timeout per singola richiesta HTTP: evita che un endpoint che si blocca con
// Redis giù blocchi l'intero harness. Il timeout viene registrato come esito.
const HTTP_TIMEOUT_MS = Number(process.env.LATENCY_HTTP_TIMEOUT_MS || 15000);
// Fixture già esistente (es. creata in un run precedente sullo stesso DB):
// permette di misurare like/commento anche quando la creazione del post è
// bloccata dallo scenario (Redis giù).
const PRESET_POST_ID = process.env.LATENCY_POST_ID || null;

const hr = () => Number(process.hrtime.bigint() / 1000000n);
const r1 = (v) => Math.round(v * 10) / 10;

const results = [];
function rec(label, httpMs, persist, httpError = null) {
  results.push({
    label,
    httpMs: httpMs == null ? null : r1(httpMs),
    httpError,
    persist,
  });
}

async function newUser(prefix) {
  const unique = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  return {
    email: `lat.${prefix}.${unique}@vybe.local`,
    username: `lat_${prefix}_${unique}`,
    password: 'Playwright1!',
    name: 'Latency',
    surname: 'Probe',
    age: 25,
    country: 'IT',
    sex: 'O',
  };
}

async function signupAndLogin(user) {
  const ctx = await request.newContext({ baseURL: BASE, timeout: HTTP_TIMEOUT_MS });
  const su = await ctx.post('/api/v1/auth/signup', {
    data: {
      email: user.email,
      username: user.username,
      password: user.password,
      name: user.name,
      surname: user.surname,
      age: user.age,
      country: user.country,
      sex: user.sex,
    },
  });
  if (!su.ok()) throw new Error(`signup ${su.status()}: ${(await su.text()).slice(0, 200)}`);
  const si = await ctx.post('/api/v1/auth/signin', {
    data: { email: user.email, password: user.password },
  });
  if (!si.ok()) throw new Error(`signin ${si.status()}: ${(await si.text()).slice(0, 200)}`);
  const me = await ctx.get('/api/v1/auth/me');
  const body = await me.json().catch(() => null);
  const id = body?.user?._id || body?.data?.user?._id || body?.data?._id || body?._id;
  if (!id) throw new Error('userId non risolto da /auth/me');
  return { ctx, id, user };
}

async function csrf(ctx) {
  const r = await ctx.get('/api/v1/auth/csrf-token');
  const b = await r.json().catch(() => null);
  return b?.data?.token || b?.token || null;
}

async function onboard(ctx, topic = 'insight') {
  const r = await ctx.get(`/api/v1/topics/${encodeURIComponent(topic)}`);
  return r.ok();
}

async function timed(fn) {
  const t0 = hr();
  try {
    const res = await fn();
    return { ms: hr() - t0, res, error: null };
  } catch (e) {
    // Timeout/errore di trasporto: registrato come esito, non come crash.
    return { ms: hr() - t0, res: null, error: e?.message || String(e) };
  }
}

async function listNotifications(ctx) {
  const r = await ctx.get('/api/v1/notifications');
  if (!r.ok()) return null;
  const b = await r.json().catch(() => null);
  return b?.data?.notifications || b?.notifications || [];
}

async function waitPersist(ctx, type, senderUsername, timeoutMs) {
  const t0 = hr();
  const deadline = t0 + timeoutMs;
  let lastObserved = null;
  while (hr() < deadline) {
    const list = await listNotifications(ctx);
    lastObserved = list ? list.length : 'http-error';
    if (list) {
      const hit = list.find(
        (n) => n?.type === type && (n?.sender?.username || '') === senderUsername,
      );
      if (hit) return { found: true, ms: hr() - t0, id: String(hit._id) };
    }
    await new Promise((res) => setTimeout(res, 150));
  }
  return { found: false, ms: hr() - t0, lastObserved };
}

async function main() {
  const A = await signupAndLogin(await newUser(`a${TAG}`));
  const B = await signupAndLogin(await newUser(`b${TAG}`));
  await onboard(B.ctx);
  await onboard(A.ctx);

  let postId = PRESET_POST_ID;
  if (!postId) {
    const csrfB = await csrf(B.ctx);
    const postRes = await B.ctx.post('/api/v1/posts/create', {
      multipart: { content: `latency probe ${TAG}`, topic: 'insight', postType: 'insight' },
      headers: csrfB ? { 'x-csrf-token': csrfB } : undefined,
    });
    if (!postRes.ok()) {
      throw new Error(`publish ${postRes.status()}: ${(await postRes.text()).slice(0, 200)}`);
    }
    const postBody = await postRes.json().catch(() => null);
    postId = postBody?.post?._id || postBody?.data?.post?._id || postBody?.data?._id;
    if (!postId) throw new Error('postId non risolto');
  }

  const csrfA = await csrf(A.ctx);
  const hdrs = csrfA ? { 'x-csrf-token': csrfA } : undefined;

  // 1) FOLLOW: A segue B → notifica a B
  const follow = await timed(() => A.ctx.post(`/api/v1/users/follow/${B.id}`, { headers: hdrs }));
  const followPersist =
    follow.res && follow.res.status() < 400
      ? await waitPersist(B.ctx, 'follow', A.user.username, PERSIST_TIMEOUT_MS)
      : { skipped: true };
  rec(`follow (status=${follow.res?.status() ?? 'ERR'})`, follow.ms, followPersist, follow.error);

  // 2) LIKE: A mette like al post di B → notifica a B
  const like = await timed(() => A.ctx.put(`/api/v1/posts/${postId}/like`, { headers: hdrs }));
  const likePersist =
    like.res && like.res.status() < 400
      ? await waitPersist(B.ctx, 'like', A.user.username, PERSIST_TIMEOUT_MS)
      : { skipped: true };
  rec(`like (status=${like.res?.status() ?? 'ERR'})`, like.ms, likePersist, like.error);

  // 3) COMMENT: A commenta il post di B → notifica a B
  const comment = await timed(() =>
    A.ctx.post('/api/v1/comments/create', {
      data: { content: `latency comment ${TAG}`, postId, topic: 'insight', category: 'integrazione' },
      headers: hdrs,
    }),
  );
  const commentPersist =
    comment.res && comment.res.status() < 400
      ? await waitPersist(B.ctx, 'comment', A.user.username, PERSIST_TIMEOUT_MS)
      : { skipped: true };
  rec(`comment (status=${comment.res?.status() ?? 'ERR'})`, comment.ms, commentPersist, comment.error);

  await A.ctx.dispose();
  await B.ctx.dispose();
}

let error = null;
try {
  await main();
} catch (e) {
  error = e;
}

console.log(
  JSON.stringify({ run: RUN, tag: TAG, base: BASE, results, error: error?.message || null }, null, 2),
);
process.exit(error ? 4 : 0);
