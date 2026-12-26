#!/usr/bin/env bash
set -euo pipefail

OUT_DIR="${1:?usage: collect-ci-diagnostics.sh OUTPUT_DIR}"
mkdir -p "$OUT_DIR"
ARTIFACTS_JSON="$OUT_DIR/artifacts.json"

: "${GITHUB_API_URL:?GITHUB_API_URL is required}"
: "${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is required}"
: "${GITHUB_RUN_ID:?GITHUB_RUN_ID is required}"
: "${GITHUB_SHA:?GITHUB_SHA is required}"
: "${GITHUB_TOKEN:?GITHUB_TOKEN is required}"

curl --fail --silent --show-error --location \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  -H "Accept: application/vnd.github+json" \
  "$GITHUB_API_URL/repos/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID/artifacts?per_page=100" \
  --output "$ARTIFACTS_JSON"

PREFIX="key-os-test-diagnostics-$GITHUB_SHA-node-"
mapfile -t ARTIFACT_IDS < <(node --input-type=module - "$ARTIFACTS_JSON" "$PREFIX" <<'NODE'
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const prefix = process.argv[3];
for (const artifact of data.artifacts || []) {
  if (!artifact.expired && artifact.name.startsWith(prefix)) console.log(artifact.id);
}
NODE
)

if [ "${#ARTIFACT_IDS[@]}" -eq 0 ]; then
  echo "No matching test-diagnostics artifacts found for this workflow run."
  exit 0
fi

for artifact_id in "${ARTIFACT_IDS[@]}"; do
  archive="$OUT_DIR/artifact-$artifact_id.zip"
  destination="$OUT_DIR/artifact-$artifact_id"
  mkdir -p "$destination"
  curl --fail --silent --show-error --location \
    -H "Authorization: Bearer $GITHUB_TOKEN" \
    -H "Accept: application/vnd.github+json" \
    "$GITHUB_API_URL/repos/$GITHUB_REPOSITORY/actions/artifacts/$artifact_id/zip" \
    --output "$archive"

  if unzip -Z1 "$archive" | grep -Eq '(^/|(^|/)\.\.(/|$))'; then
    echo "Refusing archive with unsafe path entries: $artifact_id" >&2
    exit 1
  fi
  unzip -oq "$archive" -d "$destination"
  rm -f "$archive"
done

echo "Downloaded ${#ARTIFACT_IDS[@]} matching diagnostic artifact(s)."
