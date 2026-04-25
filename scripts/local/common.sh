#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"

cd "$ROOT_DIR"

if [[ -x /opt/homebrew/opt/node@24/bin/node ]]; then
  export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
fi

reload_project_env() {
  if [[ -f "$ROOT_DIR/.env" ]]; then
    set -a
    # shellcheck disable=SC1091
    source "$ROOT_DIR/.env"
    set +a
  fi
}

reload_project_env

activate_local_venv() {
  if [[ -f "$ROOT_DIR/.venv/bin/activate" ]]; then
    # shellcheck disable=SC1091
    source "$ROOT_DIR/.venv/bin/activate"
  fi
}

resolve_python_bin() {
  if command -v python3 >/dev/null 2>&1; then
    printf '%s\n' "python3"
    return 0
  fi

  if command -v python >/dev/null 2>&1; then
    printf '%s\n' "python"
    return 0
  fi

  echo "Python is required to run the edge AI safety service." >&2
  return 1
}

default_operator_org_code() {
  printf '%s\n' "${NORA_LOCAL_OPERATOR_ORG_CODE:-NORA-DEMO}"
}

default_operator_ward_code() {
  if [[ -n "${NORA_DASHBOARD_WARD_CODE:-}" ]]; then
    printf '%s\n' "$NORA_DASHBOARD_WARD_CODE"
    return 0
  fi

  if [[ -n "${NORA_WARD_ID:-}" ]]; then
    printf '%s\n' "$NORA_WARD_ID"
    return 0
  fi

  printf '%s\n' "WARD-A"
}
