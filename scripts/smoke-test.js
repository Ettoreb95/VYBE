const BASE_URL = process.env.BASE_URL || 'http://localhost:5001';

const jar = {};
const setCookieFromResponse = (res) => {
  const sc = res.headers.get('set-cookie');
  if (!sc) return;
  const parts = sc.split(/,(?=[^;]+=[^;]+)/g);
  for (const p of parts) {
    const [cookiePair] = p.split(';');
    const [name, value] = cookiePair.split('=');
    if (name && value) {
      jar[name.trim()] = value.trim();
    }
  }
};

const buildCookieHeader = () =>
  Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');

const j = (o) => JSON.stringify(o, null, 2);

const run = async () => {
  // a) health
  const r1 = await fetch(`${BASE_URL}/api/health`);
  if (!r1.ok) throw new Error(`Health check failed: ${r1.status}`);
  const h = await r1.json();
  if (h.status !== 'ok' || !h.timestamp || !h.version) {
    throw new Error(`Health payload invalid: ${j(h)}`);
  }

  // b) signup
  const email = `smoke_${Date.now()}@example.com`;
  const password = 'SmokeTest1!';
  const username = `smoke_${Math.floor(Math.random() * 1e6)}`;
  const r2 = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, username }),
  });
  if (![201, 409].includes(r2.status)) {
    const body = await r2.text();
    throw new Error(`Signup failed: ${r2.status} ${body}`);
  }

  // c) signin
  const r3 = await fetch(`${BASE_URL}/api/auth/signin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!r3.ok) {
    const body = await r3.text();
    throw new Error(`Signin failed: ${r3.status} ${body}`);
  }
  setCookieFromResponse(r3);
  const cookieHeader = buildCookieHeader();
  if (!cookieHeader) throw new Error('Missing auth cookie after signin');

  // d) posts
  const r4 = await fetch(`${BASE_URL}/api/posts`, {
    headers: { Cookie: cookieHeader },
  });
  if (!r4.ok) throw new Error(`Posts failed: ${r4.status}`);
  const posts = await r4.json();
  if (!Array.isArray(posts)) {
    throw new Error(`Posts payload invalid: ${j(posts)}`);
  }

  // e) me
  const r5 = await fetch(`${BASE_URL}/api/users/me`, {
    headers: { Cookie: cookieHeader },
  });
  if (!r5.ok) {
    const body = await r5.text();
    throw new Error(`Me failed: ${r5.status} ${body}`);
  }
  const me = await r5.json();
  if (!me || typeof me !== 'object') {
    throw new Error(`Me payload invalid: ${j(me)}`);
  }

  // f) logout
  const r6 = await fetch(`${BASE_URL}/api/auth/logout`, {
    method: 'DELETE',
    headers: { Cookie: cookieHeader },
  });
  if (!r6.ok) throw new Error(`Logout failed: ${r6.status}`);

  console.log('SMOKE TEST: OK');
};

run().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});

