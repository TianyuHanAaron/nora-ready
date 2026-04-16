#!/usr/bin/env bash
set -euo pipefail

API_URL="${NORA_API_URL:-http://127.0.0.1:${API_PORT:-4000}}"
WORKFLOW_URL="${NORA_WORKFLOW_URL:-http://127.0.0.1:${WORKFLOW_PORT:-4010}}"
BRIDGE_URL="${NORA_BRIDGE_URL:-http://127.0.0.1:${NORA_BRIDGE_PORT:-4030}}"
INTEGRATION_SIM_URL="${NORA_INTEGRATION_SIM_URL:-http://127.0.0.1:${INTEGRATION_SIM_PORT:-4040}}"
BEDSIDE_URL="${NORA_BEDSIDE_URL:-http://127.0.0.1:3000}"
NURSE_URL="${NORA_NURSE_URL:-http://127.0.0.1:3001}"
ADMIN_URL="${NORA_ADMIN_URL:-http://127.0.0.1:3002}"

check_endpoint() {
  local label="$1"
  local url="$2"
  echo "Checking ${label}: ${url}"
  curl -fsS "${url}" >/dev/null
}

check_endpoint "API health" "${API_URL}/health"
check_endpoint "API readiness" "${API_URL}/ready"
check_endpoint "API metrics" "${API_URL}/metrics"
check_endpoint "Workflow health" "${WORKFLOW_URL}/health"
check_endpoint "Workflow readiness" "${WORKFLOW_URL}/ready"
check_endpoint "Workflow metrics" "${WORKFLOW_URL}/metrics"
check_endpoint "Bridge health" "${BRIDGE_URL}/health"
check_endpoint "Bridge readiness" "${BRIDGE_URL}/ready"
check_endpoint "Bridge metrics" "${BRIDGE_URL}/metrics"
check_endpoint "Integration simulator health" "${INTEGRATION_SIM_URL}/health"
check_endpoint "Integration simulator readiness" "${INTEGRATION_SIM_URL}/ready"
check_endpoint "Integration simulator metrics" "${INTEGRATION_SIM_URL}/metrics"
check_endpoint "Bedside UI health" "${BEDSIDE_URL}/api/health"
check_endpoint "Nurse dashboard health" "${NURSE_URL}/api/health"
check_endpoint "Admin console health" "${ADMIN_URL}/api/health"

echo "NORA deployment check completed successfully."
