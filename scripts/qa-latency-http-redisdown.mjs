/* ===========================================================================
 * QA — Misura HTTP isolata per la degradazione Redis (fix/redis-http-degradation).
 *
 * Misura SEPARATAMENTE, contro un backend QA reale, per ogni ripetizione:
 *   1. la RISPOSTA HTTP di create-post / follow / like / commento
 *      (status + latenza);
 *   2. l'effetto su Mongo (post/comment creato, follow/like registrato);
 *   3. il tempo fino alla PERSISTENZA della notifica (poll su
 *      GET /api/v1/notifications del destinatario).
 *
 * Lo stato di Redis è controllato ESTERNAMENTE (docker stop/start sul container
 * QA dedicato) e dichiarato via LATENCY_RUN = up | down | restore.
 *
 * Non stampa segreti. Non modifica il repository. Nessun bypass: usa i percorsi
 * reali del prodotto (signup/signin, onboarding topic, publish).
 *
 * Prerequisiti: backend QA raggiungibile su LATENCY_BASE e, per la variante
 * Redis-up, un notification worker attivo sullo stesso MONGO_URI/Redis.
 *
 * Uso:
 *   LATENCY_BASE=http://127.0.0.1:5011 LATENCY_RUN=up      node scripts/qa-latency-http-redisdown.mjs
 *   LATENCY_BASE=http://127.0.0.1:5011 LATENCY_RUN=down    node scripts/qa-latency-http-redisdown.mjs
 *   LATENCY_BASE=http://127.0.0.1:5011 LATENCY_RUN=restore node scripts/qa-latency-http-redisdown.mjs
 *
 * Exit: 0 = misura completata, 4 = errore imprevisto.
 * ========================================================================= */
import { request } from '@playwright/test';

const BASE = process.env.LATENCY_BASE || 'http://127.0.0.1:5011';
const RUN = (process.env.LATENCY_RUN || 'up').toLowerCase();
const TAG = process.env.LATENCY_TAG || `${Date.now()}`;
const REPS = Math.max(1, Number(process.env.LATENCY_REPEATS || 5));

// Timeout per singola richiesta HTTP: evita che un endpoint bloccato con Redis
// giù blocchi l'intero harness. Il timeout viene registrato come esito.
const HTTP_TIMEOUT_MS = Number(process.env.LATENCY_HTTP_TIMEOUT_MS || 15000);
// Timeout di persistenza notifica: più corto quando Redis è down (la notifica
// non può essere consegnata, quindi non ha senso attendere a lungo).
const DEFAULT_PERSIST_MS = RUN === 'down' ? 3000 : 20000;
const PERSIST_TIMEOUT_MS = Number(
  process.env.LATENCY_PERSIST_TIMEOUT_MS || DEFAULT_PERSIST_MS,
);
// Soglia locale di regressione (NON uno SLO di produzione).
const TARGET_MS = Number(process.env.LATENCY_TARGET_MS || 2000);

// Id sintatticamente valido usato come target di like/commento quando non è
// possibile creare un post (auth fail-closed): serve solo a emettere la
// richiesta verso l'endpoint reale e misurarne la latenza degradata.
const PLACEHOLDER_ID = '000000000000000000000000';

const hr = () => Number(process.hrtime.bigint() / 1000000n);
const r1 = (v) => Math.round(v * 10) / 10;

const ops = { 'create-post': [], follow: [], like: [], comment: [] };
function push(op, sample) {
  (ops[op] ||= []).push(sample);
}

function computeStats(samples) {
  const ms = samples
    .filter((s) => s.httpMs != null)
    .map((s) => s.httpMs)
    .sort((a, b) => a - b);
  if (!ms.length) return { n: 0, median: null, max: null, underTarget: false };
  const mid = Math.floor(ms.length / 2);
  const median = ms.length % 2 ? ms[mid] : (ms[mid - 1] + ms[mid]) / 2;
  return {
    n: ms.length,
    median: r1(median),
    max: r1(ms[ms.length - 1]),
    underTarget: ms[ms.length - 1] < TARGET_MS,
  };
}

async function newUser(prefix, i) {
  const unique = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  return {
    email: `lat.${prefix}.${i}.${unique}@vybe.local`,
    username: `lat_${prefix}_${i}_${unique}`,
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

  // L'id utente arriva dal body di signin (percorso di prodotto reale). NON si
  // dipende da /auth/me perché quella rotta è protetta da isAuth → con Redis
  // giù risponde fail-closed (503): usarla come unica sorgente impedirebbe di
  // misurare le operazioni autenticate nello scenario DOWN.
  const siBody = await si.json().catch(() => null);
  let id = siBody?.user?._id || siBody?.user?.id || null;

  if (!id) {
    const me = await ctx.get('/api/v1/auth/me');
    const body = await me.json().catch(() => null);
    id = body?.user?._id || body?.data?.user?._id || body?.data?._id || body?._id;
  }
  if (!id) throw new Error('userId non risolto (signin body + /auth/me)');
  return { ctx, id: String(id), user };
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
  while (hr() < deadline) {
    const list = await listNotifications(ctx);
    if (list) {
      const hit = list.find(
        (n) => n?.type === type && (n?.sender?.username || '') === senderUsername,
      );
      if (hit) return { found: true, ms: r1(hr() - t0), id: String(hit._id) };
    }
    await new Promise((res) => setTimeout(res, 150));
  }
  return { found: false, ms: r1(hr() - t0), timeout: true };
}

/** Una ripetizione = coppia (A, B) fresca + 4 operazioni misurate. */
async function runIteration(i) {
  const A = await signupAndLogin(await newUser('a', i));
  const B = await signupAndLogin(await newUser('b', i));
  await onboard(A.ctx);
  await onboard(B.ctx);

  const csrfA = await csrf(A.ctx);
  const csrfB = await csrf(B.ctx);
  const hdrsA = csrfA ? { 'x-csrf-token': csrfA } : undefined;
  const hdrsB = csrfB ? { 'x-csrf-token': csrfB } : undefined;

  // 1) CREATE-POST: B pubblica un post (target per like/commento).
  const createPost = await timed(() =>
    B.ctx.post('/api/v1/posts/create', {
      multipart: { content: `latency probe ${TAG} rep${i}`, topic: 'insight', postType: 'insight' },
      headers: hdrsB,
    }),
  );
  const postBody = createPost.res ? await createPost.res.json().catch(() => null) : null;
  const postId =
    postBody?.post?._id || postBody?.data?.post?._id || postBody?.data?._id || null;
  push('create-post', {
    rep: i,
    status: createPost.res?.status() ?? null,
    httpMs: r1(createPost.ms),
    httpError: createPost.error,
    mongoEffect: Boolean(postId),
  });

  const postOk = Boolean(postId) && createPost.res && createPost.res.status() < 400;

  // 2) FOLLOW: A segue B → notifica a B.
  const follow = await timed(() => A.ctx.post(`/api/v1/users/follow/${B.id}`, { headers: hdrsA }));
  const followOk = follow.res && follow.res.status() < 400;
  push('follow', {
    rep: i,
    status: follow.res?.status() ?? null,
    httpMs: r1(follow.ms),
    httpError: follow.error,
    mongoEffect: Boolean(followOk),
    persist: followOk
      ? await waitPersist(B.ctx, 'follow', A.user.username, PERSIST_TIMEOUT_MS)
      : { skipped: true },
  });

  // 3) LIKE: A mette like al post di B → notifica a B.
  // Con Redis giù create-post è fail-closed (503) e non esiste un postId reale:
  // la richiesta viene comunque emessa per misurare l'endpoint sotto
  // degradazione. Il layer di auth (dipendenza obbligatoria non disponibile)
  // risponde prima dell'handler, quindi postId non è raggiunto.
  const likeTargetId = postId || PLACEHOLDER_ID;
  const like = await timed(() =>
    A.ctx.put(`/api/v1/posts/${likeTargetId}/like`, { headers: hdrsA }),
  );
  const likeOk = like.res && like.res.status() < 400;
  push('like', {
    rep: i,
    status: like.res?.status() ?? null,
    httpMs: r1(like.ms),
    httpError: like.error,
    precondition: postOk ? 'post-created' : 'no-post',
    mongoEffect: Boolean(likeOk),
    persist: likeOk
      ? await waitPersist(B.ctx, 'like', A.user.username, PERSIST_TIMEOUT_MS)
      : { skipped: true },
  });

  // 4) COMMENT: A commenta il post di B → notifica a B.
  const comment = await timed(() =>
    A.ctx.post('/api/v1/comments/create', {
      data: {
        content: `latency comment ${TAG} rep${i}`,
        postId: likeTargetId,
        topic: 'insight',
        category: 'integrazione',
      },
      headers: hdrsA,
    }),
  );
  const commentOk = comment.res && comment.res.status() < 400;
  push('comment', {
    rep: i,
    status: comment.res?.status() ?? null,
    httpMs: r1(comment.ms),
    httpError: comment.error,
    precondition: postOk ? 'post-created' : 'no-post',
    mongoEffect: Boolean(commentOk),
    persist: commentOk
      ? await waitPersist(B.ctx, 'comment', A.user.username, PERSIST_TIMEOUT_MS)
      : { skipped: true },
  });

  await A.ctx.dispose();
  await B.ctx.dispose();
}

async function main() {
  for (let i = 0; i < REPS; i += 1) {
    await runIteration(i);
  }
}

let error = null;
try {
  await main();
} catch (e) {
  error = e;
}

const summary = {};
for (const [op, samples] of Object.entries(ops)) {
  summary[op] = { stats: computeStats(samples), samples };
}

console.log(
  JSON.stringify(
    {
      run: RUN,
      tag: TAG,
      base: BASE,
      repeats: REPS,
      targetMs: TARGET_MS,
      summary,
      error: error?.message || null,
    },
    null,
    2,
  ),
);
process.exit(error ? 4 : 0);
