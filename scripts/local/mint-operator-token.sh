#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/common.sh"
source "$SCRIPT_DIR/token-utils.sh"

ROLE="${1:-nurse}"
ORG_CODE="${2:-$(default_operator_org_code)}"
WARD_CODE="${3:-$(default_operator_ward_code)}"

if ! OUTPUT="$(pnpm --silent --dir services/api token:operator "$ROLE" "$ORG_CODE" "$WARD_CODE" 2>&1)"; then
  printf '%s\n' "$OUTPUT" >&2
  exit 1
fi

TOKEN="$(printf '%s\n' "$OUTPUT" | extract_operator_token)"

printf '%s\n' "$OUTPUT"

if [[ -z "$TOKEN" ]]; then
  echo "Failed to parse the minted operator token." >&2
  exit 1
fi

ENV_FILE="$ROOT_DIR/.env"
TMP_FILE="$(mktemp)"
UPDATED=0

if [[ -f "$ENV_FILE" ]]; then
  while IFS= read -r line || [[ -n "$line" ]]; do
    if [[ "$line" == NORA_OPERATOR_BEARER_TOKEN=* ]]; then
      printf 'NORA_OPERATOR_BEARER_TOKEN=%s\n' "$TOKEN" >> "$TMP_FILE"
      UPDATED=1
    else
      printf '%s\n' "$line" >> "$TMP_FILE"
    fi
  done < "$ENV_FILE"
fi

if [[ "$UPDATED" -eq 0 ]]; then
  printf 'NORA_OPERATOR_BEARER_TOKEN=%s\n' "$TOKEN" >> "$TMP_FILE"
fi

mv "$TMP_FILE" "$ENV_FILE"
echo
echo "Updated .env with NORA_OPERATOR_BEARER_TOKEN for role '$ROLE' on ward '$WARD_CODE'."
