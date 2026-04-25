#!/usr/bin/env bash
set -euo pipefail

extract_operator_token() {
  grep -Eo '[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+' | tail -n 1
}
