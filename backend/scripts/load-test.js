import http from 'k6/http';
import ws from 'k6/ws';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5001';
const API = `${BASE_URL}/api`;
const EMAIL = __ENV.K6_EMAIL || 'test@example.com';
const PASSWORD = __ENV.K6_PASSWORD || 'Password1!';
const WS_BASE = __ENV.WS_URL || BASE_URL.replace('http', 'ws');

const wsErrors = new Counter('ws_errors');

export const options = {
  scenarios: {
    http_feed: {
      executor: 'constant-vus',
      vus: 50,
      duration: '30s',
      exec: 'getFeed',
    },
    http_login: {
      executor: 'constant-vus',
      vus: 20,
      duration: '30s',
      exec: 'login',
    },
    socket_test: {
      executor: 'constant-vus',
      vus: 30,
      duration: '30s',
      exec: 'socketTest',
    },
  },
  thresholds: {
    // obiettivi latenza
    'http_req_duration{scenario:http_feed}': ['p(95)<500'],
    'http_req_duration{scenario:http_login}': ['p(95)<500'],
    // errori globali http
    http_req_failed: ['rate<0.01'],
    // errori ws personalizzati
    ws_errors: ['rate<0.01'],
    // checks di validazione
    checks: ['rate>0.99'],
  },
};

export function setup() {
  // Effettua login una volta per ottenere cookie da riutilizzare nel feed
  const res = http.post(
    `${API}/auth/signin`,
    JSON.stringify({ email: EMAIL, password: PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  check(res, {
    'login setup status 200': (r) => r.status === 200,
  });
  const cookies = res.headers['Set-Cookie'];
  return { cookie: cookies };
}

export function login() {
  const res = http.post(
    `${API}/auth/signin`,
    JSON.stringify({ email: EMAIL, password: PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  check(res, {
    'login status 200': (r) => r.status === 200,
  });
  sleep(1);
}

export function getFeed(data) {
  const headers = data?.cookie ? { Cookie: data.cookie } : {};
  const res = http.get(`${API}/posts/feed`, { headers });
  check(res, {
    'feed status 200': (r) => r.status === 200,
  });
  sleep(1);
}

export function socketTest() {
  const url = `${WS_BASE}/socket.io/?EIO=4&transport=websocket`;
  const res = ws.connect(url, {}, function (socket) {
    socket.on('open', function () {
      // attende brevemente e chiude
      socket.setTimeout(function () {
        socket.close();
      }, 1000);
    });
    socket.on('error', function () {
      wsErrors.add(1);
    });
  });
  check(
    res,
    { 'ws connected': (r) => r && r.status === 101 },
    {
      ws: { scenario: 'socket_test' },
    },
  );
  sleep(1);
}
