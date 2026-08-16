#!/usr/bin/env bash
set -u -o pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/vybe-smoke.XXXXXX")"
COOKIE_JAR="${TMP_DIR}/cookies.txt"

RED="$(printf '\033[0;31m')"
GREEN="$(printf '\033[0;32m')"
YELLOW="$(printf '\033[1;33m')"
BLUE="$(printf '\033[0;34m')"
RESET="$(printf '\033[0m')"

PASS_COUNT=0
FAIL_COUNT=0

SMOKE_BASE_URL="${SMOKE_BASE_URL:-${BACKEND_URL:-http://localhost:5001}}"
SMOKE_BASE_URL="${SMOKE_BASE_URL%/}"
if [[ "${SMOKE_BASE_URL}" == */api/v1 ]]; then
  API_BASE_URL="${SMOKE_BASE_URL}"
  HTTP_BASE_URL="${SMOKE_BASE_URL%/api/v1}"
else
  HTTP_BASE_URL="${SMOKE_BASE_URL}"
  API_BASE_URL="${SMOKE_API_BASE_URL:-${HTTP_BASE_URL}/api/v1}"
fi

SMOKE_CONNECT_TIMEOUT="${SMOKE_CONNECT_TIMEOUT:-10}"
SMOKE_MAX_TIME="${SMOKE_MAX_TIME:-30}"
SMOKE_KNOWN_VERIFY_OTP="${SMOKE_KNOWN_VERIFY_OTP:-654321}"
SMOKE_ENABLE_DB_VERIFY="${SMOKE_ENABLE_DB_VERIFY:-true}"
SMOKE_SOCKET_TIMEOUT_MS="${SMOKE_SOCKET_TIMEOUT_MS:-10000}"
SMOKE_USER_AGENT="${SMOKE_USER_AGENT:-VYBE-GoLive-Smoke/1.0}"

UNIQUE_SUFFIX="$(date +%s)_$RANDOM"
SMOKE_EMAIL="${SMOKE_EMAIL:-smoke_${UNIQUE_SUFFIX}@example.com}"
SMOKE_USERNAME="${SMOKE_USERNAME:-smoke_${UNIQUE_SUFFIX}}"
SMOKE_PASSWORD="${SMOKE_PASSWORD:-SmokeTest1!}"

LAST_STATUS=""
LAST_BODY_FILE=""
LAST_HEADERS_FILE=""
ACCESS_TOKEN=""
AUTH_COOKIE=""

cleanup() {
  rm -rf "${TMP_DIR}"
}
trap cleanup EXIT

log_info() {
  printf '%b[INFO]%b %s\n' "${BLUE}" "${RESET}" "$*"
}

pass() {
  PASS_COUNT=$((PASS_COUNT + 1))
  printf '%b[PASS]%b %s\n' "${GREEN}" "${RESET}" "$*"
}

fail() {
  FAIL_COUNT=$((FAIL_COUNT + 1))
  printf '%b[FAIL]%b %s\n' "${RED}" "${RESET}" "$*"
}

warn() {
  printf '%b[WARN]%b %s\n' "${YELLOW}" "${RESET}" "$*"
}

json_eval() {
  local file="$1"
  local expression="$2"
  node - "$file" "$expression" <<'NODE'
const fs = require('fs');
const [filePath, expr] = process.argv.slice(2);
const raw = fs.readFileSync(filePath, 'utf8');
const data = raw ? JSON.parse(raw) : null;
const parts = String(expr || '')
  .split('.')
  .map((part) => part.trim())
  .filter(Boolean);
let current = data;
for (const part of parts) {
  if (current == null) {
    current = undefined;
    break;
  }
  current = current[part];
}
if (typeof current === 'undefined') process.exit(1);
if (typeof current === 'object') {
  process.stdout.write(JSON.stringify(current));
} else {
  process.stdout.write(String(current));
}
NODE
}

read_cookie() {
  local cookie_name="$1"
  awk -v name="${cookie_name}" '$6 == name {print $7}' "${COOKIE_JAR}" | tail -n 1
}

api_request() {
  local method="$1"
  local url="$2"
  local payload="${3:-}"

  LAST_BODY_FILE="${TMP_DIR}/body_$(date +%s%N)_$RANDOM.json"
  LAST_HEADERS_FILE="${TMP_DIR}/headers_$(date +%s%N)_$RANDOM.txt"

  local curl_args=(
    -sS
    --connect-timeout "${SMOKE_CONNECT_TIMEOUT}"
    --max-time "${SMOKE_MAX_TIME}"
    -D "${LAST_HEADERS_FILE}"
    -o "${LAST_BODY_FILE}"
    -w '%{http_code}'
    -c "${COOKIE_JAR}"
    -b "${COOKIE_JAR}"
    -H "Accept: application/json"
    -H "User-Agent: ${SMOKE_USER_AGENT}"
    -X "${method}"
  )

  if [[ -n "${payload}" ]]; then
    curl_args+=(-H "Content-Type: application/json" --data "${payload}")
  fi

  LAST_STATUS="$(curl "${curl_args[@]}" "${url}")"
}

multipart_request() {
  local method="$1"
  local url="$2"
  local file_path="$3"

  LAST_BODY_FILE="${TMP_DIR}/body_$(date +%s%N)_$RANDOM.json"
  LAST_HEADERS_FILE="${TMP_DIR}/headers_$(date +%s%N)_$RANDOM.txt"

  LAST_STATUS="$(
    curl \
      -sS \
      --connect-timeout "${SMOKE_CONNECT_TIMEOUT}" \
      --max-time "${SMOKE_MAX_TIME}" \
      -D "${LAST_HEADERS_FILE}" \
      -o "${LAST_BODY_FILE}" \
      -w '%{http_code}' \
      -c "${COOKIE_JAR}" \
      -b "${COOKIE_JAR}" \
      -H "Accept: application/json" \
      -H "User-Agent: ${SMOKE_USER_AGENT}" \
      -X "${method}" \
      -F "file=@${file_path}" \
      "${url}"
  )"
}

ensure_known_verify_otp() {
  if [[ "${SMOKE_ENABLE_DB_VERIFY}" != "true" ]]; then
    warn "Skipping DB-assisted email verification override because SMOKE_ENABLE_DB_VERIFY=${SMOKE_ENABLE_DB_VERIFY}"
    return 1
  fi

  if [[ -z "${MONGO_URI:-}" ]]; then
    warn "Skipping DB-assisted email verification override because MONGO_URI is not set"
    return 1
  fi

  (
    cd "${REPO_ROOT}/backend"
    USER_EMAIL="${SMOKE_EMAIL}" TEST_OTP="${SMOKE_KNOWN_VERIFY_OTP}" node --input-type=module <<'NODE'
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from './models/user.model.js';

const email = process.env.USER_EMAIL;
const otp = process.env.TEST_OTP;
const uri = process.env.MONGO_URI;

if (!email || !otp || !uri) {
  throw new Error('USER_EMAIL, TEST_OTP and MONGO_URI are required');
}

await mongoose.connect(uri);

const user = await User.findOne({ email }).select('+verifyOtp +verifyOtpExpires +isVerified');
if (!user) {
  throw new Error(`Smoke user not found: ${email}`);
}

user.isVerified = false;
user.verifyOtp = await bcrypt.hash(String(otp), 10);
user.verifyOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
await user.save();

await mongoose.disconnect();
NODE
  )
}

socket_handshake_check() {
  (
    cd "${REPO_ROOT}/frontend"
    SOCKET_BASE_URL="${HTTP_BASE_URL}" SOCKET_COOKIE="${AUTH_COOKIE}" SOCKET_TIMEOUT_MS="${SMOKE_SOCKET_TIMEOUT_MS}" node --input-type=module <<'NODE'
import { io } from 'socket.io-client';

const baseUrl = process.env.SOCKET_BASE_URL;
const cookie = process.env.SOCKET_COOKIE || '';
const timeoutMs = Number(process.env.SOCKET_TIMEOUT_MS || 10000);

if (!baseUrl) {
  throw new Error('SOCKET_BASE_URL is required');
}

const socket = io(baseUrl, {
  transports: ['websocket', 'polling'],
  withCredentials: true,
  extraHeaders: cookie ? { Cookie: cookie } : undefined,
  timeout: timeoutMs,
  reconnection: false,
});

const closeAndFail = (message) => {
  try {
    socket.close();
  } catch {}
  throw new Error(message);
};

const timer = setTimeout(() => {
  closeAndFail(`Socket timeout after ${timeoutMs}ms`);
}, timeoutMs);

socket.on('connect', () => {
  clearTimeout(timer);
  socket.close();
  process.exit(0);
});

socket.on('connect_error', (error) => {
  clearTimeout(timer);
  closeAndFail(error?.message || 'Socket connect_error');
});
NODE
  )
}

prepare_test_image() {
  local existing_fixture="${REPO_ROOT}/backend/backend/tests/fixtures/test-image.jpg"
  if [[ -f "${existing_fixture}" ]]; then
    printf '%s' "${existing_fixture}"
    return 0
  fi

  local generated="${TMP_DIR}/smoke-image.png"
  GENERATED_IMAGE_PATH="${generated}" node <<'NODE'
const fs = require('fs');
const pngBase64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9sH2mXQAAAAASUVORK5CYII=';
fs.writeFileSync(process.env.GENERATED_IMAGE_PATH, Buffer.from(pngBase64, 'base64'));
NODE
  printf '%s' "${generated}"
}

run_test() {
  local name="$1"
  shift
  if "$@"; then
    pass "${name}"
  else
    fail "${name}"
  fi
}

test_server_health() {
  api_request "GET" "${API_BASE_URL}/health"
  [[ "${LAST_STATUS}" == "200" ]] || {
    cat "${LAST_BODY_FILE}" >&2
    return 1
  }
  [[ "$(json_eval "${LAST_BODY_FILE}" "status" 2>/dev/null || true)" == "ok" ]]
}

test_db_health() {
  api_request "GET" "${API_BASE_URL}/health/db"
  [[ "${LAST_STATUS}" == "200" ]] || {
    cat "${LAST_BODY_FILE}" >&2
    return 1
  }
  [[ "$(json_eval "${LAST_BODY_FILE}" "status" 2>/dev/null || true)" == "ok" ]]
}

test_redis_health() {
  api_request "GET" "${API_BASE_URL}/health/redis"
  if [[ "${LAST_STATUS}" == "200" ]]; then
    [[ "$(json_eval "${LAST_BODY_FILE}" "status" 2>/dev/null || true)" == "ok" ]] && return 0
    [[ "$(json_eval "${LAST_BODY_FILE}" "data.status" 2>/dev/null || true)" == "ok" ]] && return 0
    return 1
  fi

  if [[ "${LAST_STATUS}" != "404" ]]; then
    cat "${LAST_BODY_FILE}" >&2
    return 1
  fi

  api_request "GET" "${API_BASE_URL}/health/deep"
  local redis_status
  redis_status="$(json_eval "${LAST_BODY_FILE}" "checks.redis.status" 2>/dev/null || true)"
  [[ "${redis_status}" == "ok" ]]
}

test_registration_and_verification() {
  local signup_payload
  signup_payload="$(cat <<JSON
{"email":"${SMOKE_EMAIL}","password":"${SMOKE_PASSWORD}","username":"${SMOKE_USERNAME}"}
JSON
)"

  api_request "POST" "${API_BASE_URL}/auth/signup" "${signup_payload}"
  [[ "${LAST_STATUS}" == "201" || "${LAST_STATUS}" == "200" ]] || {
    cat "${LAST_BODY_FILE}" >&2
    return 1
  }

  ensure_known_verify_otp || return 1

  local verify_payload
  verify_payload="$(cat <<JSON
{"email":"${SMOKE_EMAIL}","otp":"${SMOKE_KNOWN_VERIFY_OTP}"}
JSON
)"

  api_request "POST" "${API_BASE_URL}/auth/verify-email" "${verify_payload}"
  [[ "${LAST_STATUS}" == "200" ]] || {
    cat "${LAST_BODY_FILE}" >&2
    return 1
  }
  [[ "$(json_eval "${LAST_BODY_FILE}" "success" 2>/dev/null || true)" == "true" ]]
}

test_login_returns_jwt() {
  local signin_payload
  signin_payload="$(cat <<JSON
{"email":"${SMOKE_EMAIL}","password":"${SMOKE_PASSWORD}"}
JSON
)"

  api_request "POST" "${API_BASE_URL}/auth/signin" "${signin_payload}"
  [[ "${LAST_STATUS}" == "200" ]] || {
    cat "${LAST_BODY_FILE}" >&2
    return 1
  }

  ACCESS_TOKEN="$(json_eval "${LAST_BODY_FILE}" "accessToken" 2>/dev/null || true)"
  if [[ -z "${ACCESS_TOKEN}" ]]; then
    ACCESS_TOKEN="$(read_cookie "token")"
  fi
  [[ -n "${ACCESS_TOKEN}" ]] || return 1

  local token_cookie
  token_cookie="$(read_cookie "token")"
  if [[ -z "${token_cookie}" ]]; then
    token_cookie="${ACCESS_TOKEN}"
  fi
  AUTH_COOKIE="token=${token_cookie}"

  ACCESS_TOKEN="${ACCESS_TOKEN}" JWT_ACCESS_SECRET="${JWT_ACCESS_SECRET:-${JWT_SECRET:-}}" REPO_ROOT="${REPO_ROOT}" node <<'NODE'
const jwt = process.env.ACCESS_TOKEN;
if (!jwt) process.exit(1);
const parts = jwt.split('.');
if (parts.length !== 3) process.exit(1);

const decodeBase64Url = (value) => {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + padding, 'base64').toString('utf8');
};

let payload;
try {
  payload = JSON.parse(decodeBase64Url(parts[1]));
} catch {
  process.exit(1);
}

if (!payload || !payload.userId || !payload.exp) {
  process.exit(1);
}

if (process.env.JWT_ACCESS_SECRET) {
  const { createRequire } = require('module');
  const requireFromBackend = createRequire(process.env.REPO_ROOT + '/backend/package.json');
  const jwtLib = requireFromBackend('jsonwebtoken');
  try {
    jwtLib.verify(jwt, process.env.JWT_ACCESS_SECRET);
  } catch {
    process.exit(1);
  }
}
NODE
}

test_authenticated_request() {
  local me_headers="${TMP_DIR}/me_headers.txt"
  local me_body="${TMP_DIR}/me_body.json"
  local me_status

  me_status="$(
    curl \
      -sS \
      --connect-timeout "${SMOKE_CONNECT_TIMEOUT}" \
      --max-time "${SMOKE_MAX_TIME}" \
      -D "${me_headers}" \
      -o "${me_body}" \
      -w '%{http_code}' \
      -b "${COOKIE_JAR}" \
      -H "Accept: application/json" \
      -H "Cookie: ${AUTH_COOKIE}" \
      -H "User-Agent: ${SMOKE_USER_AGENT}" \
      "${API_BASE_URL}/auth/me"
  )"

  [[ "${me_status}" == "200" ]] || {
    cat "${me_body}" >&2
    return 1
  }
  [[ "$(json_eval "${me_body}" "success" 2>/dev/null || true)" == "true" ]]
}

test_socket_handshake() {
  socket_handshake_check
}

test_media_upload() {
  local image_path
  image_path="$(prepare_test_image)"
  multipart_request "POST" "${API_BASE_URL}/media/upload/image" "${image_path}"
  [[ "${LAST_STATUS}" == "201" ]] || {
    cat "${LAST_BODY_FILE}" >&2
    return 1
  }
  [[ "$(json_eval "${LAST_BODY_FILE}" "success" 2>/dev/null || true)" == "true" ]]
}

test_webpush_subscription() {
  local endpoint="https://example.push.invalid/${UNIQUE_SUFFIX}"
  local subscribe_payload
  subscribe_payload="$(cat <<JSON
{"subscription":{"endpoint":"${endpoint}","expirationTime":null,"keys":{"p256dh":"test-p256dh-${UNIQUE_SUFFIX}","auth":"test-auth-${UNIQUE_SUFFIX}"}}}
JSON
)"

  api_request "POST" "${API_BASE_URL}/push/subscribe" "${subscribe_payload}"
  [[ "${LAST_STATUS}" == "200" ]] || {
    cat "${LAST_BODY_FILE}" >&2
    return 1
  }
  [[ "$(json_eval "${LAST_BODY_FILE}" "success" 2>/dev/null || true)" == "true" ]]
}

main() {
  log_info "Running go-live smoke tests against ${HTTP_BASE_URL}"

  run_test "Server health endpoint responds 200" test_server_health
  run_test "Database connection check passes" test_db_health
  run_test "Redis connection check passes" test_redis_health
  run_test "User registration flow (create + verify) passes" test_registration_and_verification
  run_test "User login returns a valid JWT" test_login_returns_jwt
  run_test "Authenticated request with JWT succeeds" test_authenticated_request
  run_test "Socket.IO handshake succeeds" test_socket_handshake
  run_test "Media upload succeeds" test_media_upload
  run_test "WebPush subscription endpoint succeeds" test_webpush_subscription

  printf '\n'
  if [[ "${FAIL_COUNT}" -gt 0 ]]; then
    printf '%bSmoke tests failed:%b %s failed, %s passed\n' "${RED}" "${RESET}" "${FAIL_COUNT}" "${PASS_COUNT}"
    exit 1
  fi

  printf '%bSmoke tests passed:%b %s passed\n' "${GREEN}" "${RESET}" "${PASS_COUNT}"
  exit 0
}

main "$@"
