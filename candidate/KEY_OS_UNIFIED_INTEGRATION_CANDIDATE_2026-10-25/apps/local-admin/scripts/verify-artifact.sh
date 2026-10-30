#!/usr/bin/env bash
# Local helper: verify that a generated artifact exists and, for ZIPs, is structurally valid.
set -euo pipefail
if [[ $# -ne 1 ]]; then
  echo "Usage: $0 <artifact-path>" >&2
  exit 2
fi
artifact="$1"
if [[ ! -f "$artifact" ]]; then
  echo "ERROR: artifact not found: $artifact" >&2
  exit 1
fi
ls -lh -- "$artifact"
case "$artifact" in
  *.zip|*.ZIP)
    if ! command -v unzip >/dev/null 2>&1; then
      echo "ERROR: unzip is required to validate ZIP archives" >&2
      exit 1
    fi
    unzip -t "$artifact"
    ;;
esac
sha256sum -- "$artifact"
