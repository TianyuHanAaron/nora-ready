#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/common.sh"

activate_local_venv
PYTHON_BIN="$(resolve_python_bin)"

exec env PYTHONPATH=services/edge-ai-safety/src \
  "$PYTHON_BIN" -m nora_edge_ai_safety.http_server
