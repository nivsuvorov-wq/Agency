#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mkdir -p "$ROOT/evidence"
ADMIN="$ROOT/apps/local-admin"
CRM="$ROOT/apps/event-core"

printf '== Local Admin baseline ==\n'
( cd "$ADMIN" && npm test ) 2>&1 | tee "$ROOT/evidence/ADMIN_TEST_OUTPUT.txt"

printf '\n== Event Core build ==\n'
( cd "$CRM" && python3 build/build.py ) 2>&1 | tee "$ROOT/evidence/CRM_BUILD_OUTPUT.txt"

printf '\n== Event Core baseline ==\n'
( cd "$CRM" && NODE_PATH="$(npm root -g)${NODE_PATH:+:$NODE_PATH}" npm test ) 2>&1 | tee "$ROOT/evidence/CRM_TEST_OUTPUT.txt"

printf '\nNOTE: skipped PostgreSQL tests are not acceptance passes. Run live PostgreSQL 16 acceptance separately per docs/INTEGRATION_GATE_MATRIX.md.\n'
