#!/usr/bin/env bash

set -euo pipefail

if [[ "${1:-}" != "nurse" ]]; then
  echo "Usage: bash scripts/local/mint-operator-token.sh nurse" >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$SCRIPT_DIR/common.sh"

ROOT="$(repo_root)"
cd "$ROOT"

source_repo_env
pnpm --dir services/api token:operator nurse NORA-DEMO WARD-A
