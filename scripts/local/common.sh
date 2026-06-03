#!/usr/bin/env bash

set -euo pipefail

repo_root() {
  cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd
}

source_repo_env() {
  local root
  root="$(repo_root)"
  set -a
  # shellcheck disable=SC1091
  source "$root/.env"
  set +a
}
