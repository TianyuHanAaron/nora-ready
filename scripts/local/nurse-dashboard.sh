#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/common.sh"

PORT="${NORA_LOCAL_NURSE_PORT:-3101}"
DATA_MODE="${NORA_DASHBOARD_DATA_MODE:-live}"
GRAPHQL_URL="${NORA_API_GRAPHQL_URL:-http://127.0.0.1:4000/graphql}"
WARD_CODE="${NORA_DASHBOARD_WARD_CODE:-$(default_operator_ward_code)}"
ORG_CODE="${NORA_LOCAL_OPERATOR_ORG_CODE:-$(default_operator_org_code)}"

if [[ "$DATA_MODE" == "live" && -z "${NORA_OPERATOR_BEARER_TOKEN:-}" ]]; then
  echo "NORA_OPERATOR_BEARER_TOKEN is empty. Minting a nurse token automatically..." >&2
  bash "$SCRIPT_DIR/mint-operator-token.sh" nurse "$ORG_CODE" "$WARD_CODE"
  reload_project_env

  if [[ -z "${NORA_OPERATOR_BEARER_TOKEN:-}" ]]; then
    echo "Failed to populate NORA_OPERATOR_BEARER_TOKEN automatically." >&2
    exit 1
  fi
fi

exec env \
  NORA_DASHBOARD_DATA_MODE="$DATA_MODE" \
  NORA_API_GRAPHQL_URL="$GRAPHQL_URL" \
  NORA_DASHBOARD_WARD_CODE="$WARD_CODE" \
  NORA_OPERATOR_BEARER_TOKEN="${NORA_OPERATOR_BEARER_TOKEN:-}" \
  pnpm --dir apps/nurse-dashboard exec next dev --port "$PORT"
