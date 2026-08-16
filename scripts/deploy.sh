#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/vybe-deploy.XXXXXX")"

RED="$(printf '\033[0;31m')"
GREEN="$(printf '\033[0;32m')"
YELLOW="$(printf '\033[1;33m')"
BLUE="$(printf '\033[0;34m')"
RESET="$(printf '\033[0m')"

CURRENT_STEP="initializing"
DEPLOY_SUCCEEDED=0
ROLLBACK_AVAILABLE=0
ROLLBACK_COMMAND=""
ROLLBACK_COMPOSE_FILE=""

DEPLOY_ID="$(date +%Y%m%d%H%M%S)"
DEPLOY_COMPOSE_FILE="${DEPLOY_COMPOSE_FILE:-${REPO_ROOT}/docker-compose.yml}"
DEPLOY_BUILD_COMMAND="${DEPLOY_BUILD_COMMAND:-}"
DEPLOY_MIGRATION_COMMAND="${DEPLOY_MIGRATION_COMMAND:-}"
DEPLOY_RESTART_COMMAND="${DEPLOY_RESTART_COMMAND:-}"
DEPLOY_ROLLBACK_COMMAND="${DEPLOY_ROLLBACK_COMMAND:-}"
DEPLOY_PRECHECK_COMMAND="${DEPLOY_PRECHECK_COMMAND:-node scripts/pre-deploy-check.js --skip=artifacts}"
DEPLOY_POSTBUILD_CHECK_COMMAND="${DEPLOY_POSTBUILD_CHECK_COMMAND:-node scripts/pre-deploy-check.js --only=artifacts}"
DEPLOY_SMOKE_COMMAND="${DEPLOY_SMOKE_COMMAND:-bash scripts/smoke-test.sh}"
DEPLOY_COMPOSE_BUILD_SERVICES="${DEPLOY_COMPOSE_BUILD_SERVICES:-backend frontend}"
DEPLOY_COMPOSE_UP_SERVICES="${DEPLOY_COMPOSE_UP_SERVICES:-backend frontend nginx}"
DEPLOY_COMPOSE_ROLLBACK_SERVICES="${DEPLOY_COMPOSE_ROLLBACK_SERVICES:-backend frontend nginx}"
DEPLOY_COMPOSE_SNAPSHOT_SERVICES="${DEPLOY_COMPOSE_SNAPSHOT_SERVICES:-backend frontend}"

cleanup() {
  rm -rf "${TMP_DIR}"
}
trap cleanup EXIT

log_info() {
  printf '%b[INFO]%b %s\n' "${BLUE}" "${RESET}" "$*"
}

log_warn() {
  printf '%b[WARN]%b %s\n' "${YELLOW}" "${RESET}" "$*"
}

log_pass() {
  printf '%b[OK]%b %s\n' "${GREEN}" "${RESET}" "$*"
}

log_fail() {
  printf '%b[FAIL]%b %s\n' "${RED}" "${RESET}" "$*"
}

has_docker_compose() {
  command -v docker >/dev/null 2>&1 &&
    docker compose version >/dev/null 2>&1 &&
    [[ -f "${DEPLOY_COMPOSE_FILE}" ]]
}

run_shell() {
  local command="$1"
  (cd "${REPO_ROOT}" && /bin/sh -lc "${command}")
}

join_services() {
  local raw="$1"
  printf '%s' "${raw}" | xargs
}

snapshot_compose_for_rollback() {
  has_docker_compose || return 1
  [[ -n "${DEPLOY_ROLLBACK_COMMAND}" ]] && return 1

  local snapshot_services
  snapshot_services="$(join_services "${DEPLOY_COMPOSE_SNAPSHOT_SERVICES}")"
  [[ -n "${snapshot_services}" ]] || return 1

  local override_file="${TMP_DIR}/docker-compose.rollback.yml"
  {
    printf 'services:\n'
  } >"${override_file}"

  local tagged=0
  local service
  for service in ${snapshot_services}; do
    local container_id
    container_id="$(docker compose -f "${DEPLOY_COMPOSE_FILE}" ps -q "${service}" 2>/dev/null || true)"
    if [[ -z "${container_id}" ]]; then
      continue
    fi

    local image_id rollback_tag
    image_id="$(docker inspect --format '{{.Image}}' "${container_id}")"
    rollback_tag="vybe-${service}-rollback:${DEPLOY_ID}"
    docker tag "${image_id}" "${rollback_tag}"
    {
      printf '  %s:\n' "${service}"
      printf '    image: %s\n' "${rollback_tag}"
    } >>"${override_file}"
    tagged=$((tagged + 1))
  done

  if [[ "${tagged}" -eq 0 ]]; then
    rm -f "${override_file}"
    return 1
  fi

  ROLLBACK_COMPOSE_FILE="${override_file}"
  ROLLBACK_COMMAND="docker compose -f \"${DEPLOY_COMPOSE_FILE}\" -f \"${ROLLBACK_COMPOSE_FILE}\" up -d --no-build $(join_services "${DEPLOY_COMPOSE_ROLLBACK_SERVICES}")"
  ROLLBACK_AVAILABLE=1
  log_info "Docker Compose rollback snapshot captured for ${tagged} service(s)"
  return 0
}

detect_default_build_command() {
  if [[ -n "${DEPLOY_BUILD_COMMAND}" ]]; then
    printf '%s' "${DEPLOY_BUILD_COMMAND}"
    return 0
  fi

  if has_docker_compose; then
    printf 'docker compose -f "%s" build %s' \
      "${DEPLOY_COMPOSE_FILE}" \
      "$(join_services "${DEPLOY_COMPOSE_BUILD_SERVICES}")"
    return 0
  fi

  printf 'npm --prefix frontend run build'
}

detect_default_migration_command() {
  if [[ -n "${DEPLOY_MIGRATION_COMMAND}" ]]; then
    printf '%s' "${DEPLOY_MIGRATION_COMMAND}"
    return 0
  fi

  if [[ -f "${REPO_ROOT}/backend/package.json" ]]; then
    local migrate_chain=""
    if grep -q '"migrate:follows"' "${REPO_ROOT}/backend/package.json"; then
      migrate_chain='npm --prefix backend run migrate:follows'
    fi
    if grep -q '"migrate:likes"' "${REPO_ROOT}/backend/package.json"; then
      if [[ -n "${migrate_chain}" ]]; then
        migrate_chain="${migrate_chain} && "
      fi
      migrate_chain="${migrate_chain}npm --prefix backend run migrate:likes"
    fi

    if [[ -n "${migrate_chain}" ]]; then
      printf '%s' "${migrate_chain}"
      return 0
    fi
  fi

  printf '%s' ':'
}

detect_default_restart_command() {
  if [[ -n "${DEPLOY_RESTART_COMMAND}" ]]; then
    printf '%s' "${DEPLOY_RESTART_COMMAND}"
    return 0
  fi

  if has_docker_compose; then
    printf 'docker compose -f "%s" up -d %s' \
      "${DEPLOY_COMPOSE_FILE}" \
      "$(join_services "${DEPLOY_COMPOSE_UP_SERVICES}")"
    return 0
  fi

  if command -v pm2 >/dev/null 2>&1 || [[ -x "${REPO_ROOT}/backend/node_modules/.bin/pm2" ]]; then
    local pm2_bin="pm2"
    if [[ -x "${REPO_ROOT}/backend/node_modules/.bin/pm2" ]]; then
      pm2_bin="\"${REPO_ROOT}/backend/node_modules/.bin/pm2\""
    fi

    printf '%s describe vybe-backend >/dev/null 2>&1 && %s reload "%s/backend/ecosystem.config.cjs" --only vybe-backend --update-env || %s start "%s/backend/ecosystem.config.cjs" --only vybe-backend --env production' \
      "${pm2_bin}" \
      "${pm2_bin}" \
      "${REPO_ROOT}" \
      "${pm2_bin}" \
      "${REPO_ROOT}"
    return 0
  fi

  printf 'npm --prefix backend run start:prod'
}

configure_rollback() {
  if [[ -n "${DEPLOY_ROLLBACK_COMMAND}" ]]; then
    ROLLBACK_COMMAND="${DEPLOY_ROLLBACK_COMMAND}"
    ROLLBACK_AVAILABLE=1
    return 0
  fi

  snapshot_compose_for_rollback || true
}

rollback_on_failure() {
  local exit_code="$1"
  if [[ "${DEPLOY_SUCCEEDED}" -eq 1 ]]; then
    return 0
  fi

  log_fail "Deployment failed during: ${CURRENT_STEP}"

  if [[ "${ROLLBACK_AVAILABLE}" -eq 1 && -n "${ROLLBACK_COMMAND}" ]]; then
    log_warn "Starting rollback"
    if run_shell "${ROLLBACK_COMMAND}"; then
      log_pass "Rollback completed"
    else
      log_fail "Rollback command failed"
    fi
  else
    log_warn "No rollback strategy was auto-configured. Set DEPLOY_ROLLBACK_COMMAND for your environment"
  fi

  exit "${exit_code}"
}

trap 'rollback_on_failure $?' ERR

run_step() {
  local label="$1"
  local command="$2"
  CURRENT_STEP="${label}"
  log_info "${label}"
  run_shell "${command}"
  log_pass "${label}"
}

main() {
  local build_command migration_command restart_command
  build_command="$(detect_default_build_command)"
  migration_command="$(detect_default_migration_command)"
  restart_command="$(detect_default_restart_command)"

  log_info "Repository root: ${REPO_ROOT}"
  configure_rollback

  run_step "Pre-deploy validation" "${DEPLOY_PRECHECK_COMMAND}"
  run_step "Build" "${build_command}"
  run_step "Post-build artifact validation" "${DEPLOY_POSTBUILD_CHECK_COMMAND}"

  if [[ "${migration_command}" != ":" ]]; then
    run_step "Migrate" "${migration_command}"
  else
    log_warn "No migration command detected; skipping migration step"
  fi

  run_step "Restart" "${restart_command}"
  run_step "Smoke test" "${DEPLOY_SMOKE_COMMAND}"

  DEPLOY_SUCCEEDED=1
  CURRENT_STEP="completed"
  printf '\n'
  log_pass "Deploy completed successfully"
}

main "$@"
