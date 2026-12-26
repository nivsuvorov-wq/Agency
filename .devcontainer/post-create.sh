#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CANDIDATE="$ROOT/candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25"

for app in \
  "$CANDIDATE/apps/event-core" \
  "$CANDIDATE/apps/event-core/server" \
  "$CANDIDATE/apps/local-admin"; do
  echo "Installing locked dependencies: $app"
  (cd "$app" && npm ci --no-audit --no-fund)
done

echo "KEY OS workspace dependencies installed."
echo "Fast feedback: bash scripts/dev/test-fast.sh all"
echo "PostgreSQL/browser acceptance remains a separate explicit test lane."
