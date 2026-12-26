#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
CANDIDATE="$ROOT/candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25"
LOCAL_ADMIN="$CANDIDATE/apps/local-admin"
EVENT_CORE_SERVER="$CANDIDATE/apps/event-core/server"
SCOPE="${1:-all}"
LOG_DIR="$(mktemp -d)"
trap 'rm -rf "$LOG_DIR"' EXIT

run_crm() {
  cd "$LOCAL_ADMIN"
  node --check public/app.js
  node --check public/auth-ui.js
  node --check public/crm-ui.js
  node --test \
    tests/auth-proxy-mode.integration.test.mjs \
    tests/bff-http-integration.test.mjs \
    tests/event-core-bff-http-contract.test.mjs \
    tests/crm-record-tab-deep-link.test.mjs \
    tests/lead-reassignment-ui-contract.test.mjs \
    tests/crm-ui-contract.test.mjs \
    tests/crm-buyer-matching-ui-contract.test.mjs \
    tests/event-core-auth-proxy.test.mjs
  node --test --test-name-pattern='manager assignment controls remain available|manager initial assignment preserves its request ID|lead interaction form retains its idempotency key|lead interaction retries preserve the original occurredAt|first-agency lead pagination|active first-slice lead pagination' \
    tests/crm-ui-request-sequence.test.mjs
  cd "$EVENT_CORE_SERVER"
  node --test --test-concurrency=1 \
    tests/authz.test.mjs \
    tests/crm-http.test.mjs \
    tests/crm-repository.test.mjs \
    tests/lead-assignment-repository.test.mjs \
    tests/lead-status-transition.test.mjs \
    tests/first-crm-lifecycle-http-contract.test.mjs
  cd "$LOCAL_ADMIN"
}

run_provisioning() {
  cd "$EVENT_CORE_SERVER"
  node --test --test-concurrency=1 \
    tests/employee-credential-repository.test.mjs \
    tests/employee-credential-lifecycle.test.mjs \
    tests/employee-credential-schema.test.mjs \
    tests/employee-credential-runtime.test.mjs \
    tests/pwned-password-checker.test.mjs \
    tests/first-manager-bootstrap.test.mjs
  node --check scripts/provision-local-agent.mjs
  node --check scripts/bootstrap-first-manager.mjs
}

run_lane() {
  local name="$1"
  shift
  if "$@" >"$LOG_DIR/$name.log" 2>&1; then
    printf '\n===== %s: PASS =====\n' "$name"
    cat "$LOG_DIR/$name.log"
  else
    local status=$?
    printf '\n===== %s: FAIL (exit %s) =====\n' "$name" "$status" >&2
    cat "$LOG_DIR/$name.log" >&2
    return "$status"
  fi
}

case "$SCOPE" in
  crm)
    run_crm
    ;;
  provisioning)
    run_provisioning
    ;;
  all)
    run_lane crm run_crm &
    crm_pid=$!
    run_lane provisioning run_provisioning &
    provisioning_pid=$!
    status=0
    wait "$crm_pid" || status=$?
    wait "$provisioning_pid" || status=$?
    exit "$status"
    ;;
  *)
    echo "Usage: $0 [all|crm|provisioning]" >&2
    exit 2
    ;;
esac
