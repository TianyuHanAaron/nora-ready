# Observability And Alerting

Status: Draft v0.1  
Owner: Platform, Safety, and Reliability  
Last updated: 2026-04-16

## Purpose

The current observability layer covers the minimum signals needed for serious demo and pilot review. The goal is not a full observability platform. The goal is to make NORA easier to build, validate, diagnose, and recover without weakening the safety boundary.

## Operational principles

- Safety-relevant failures must be visible.
- Readiness must reflect operational dependencies, not just process liveness.
- Metrics should help distinguish healthy operation, degraded operation, and blocked operation.
- Audit review remains separate from raw operational logs.
- Frontend health should be checked synthetically at the HTTP boundary, not by inferring health from build success.

## Current runtime endpoints

### API

- `/health`
- `/ready`
- `/metrics`

Readiness reflects database configuration and database reachability. Metrics include:

- `nora_api_up`
- `nora_api_database_configured`
- `nora_api_database_reachable`

### Workflow

- `/health`
- `/ready`
- `/metrics`

Readiness reflects orchestrator availability. Metrics include:

- `nora_workflow_up`
- `nora_workflow_bedside_requests_total`
- `nora_workflow_validation_errors_total`
- `nora_workflow_internal_errors_total`
- `nora_workflow_readiness_checks_total`

### NORA Bridge

- `/health`
- `/ready`
- `/metrics`

Readiness reflects service availability and the manual-export fallback directory being available. Metrics include:

- `nora_bridge_up`
- `nora_bridge_dispatch_requests_total`
- `nora_bridge_validation_errors_total`
- `nora_bridge_internal_errors_total`
- `nora_bridge_readiness_checks_total`

### Integration simulator

- `/health`
- `/ready`
- `/metrics`

Metrics include:

- `nora_integration_sim_up`
- `nora_integration_sim_delivery_attempts_total`
- `nora_integration_sim_failure_updates_total`
- `nora_integration_sim_reset_requests_total`
- `nora_integration_sim_timeline_entries`
- `nora_integration_sim_validation_errors_total`
- `nora_integration_sim_internal_errors_total`

### Operator and bedside apps

HTTP health routes now exist for:

- `apps/bedside-ui` via `/api/health`
- `apps/nurse-dashboard` via `/api/health`
- `apps/admin-console` via `/api/health`

These routes are suitable for synthetic checks and deployment smoke tests. They are not a substitute for end-to-end workflow validation.

## Logging boundaries

Current logging is structured around the service process level:

- Fastify service logs for API, workflow, bridge, and integration simulator
- error-handler logs for validation and internal errors
- app-level HTTP health endpoints for Next.js operator surfaces

Current logging focus:

- startup and bind failures
- request validation failures
- internal server errors
- degraded-mode handling
- delivery failures and retries

## Audit vs operational telemetry

NORA keeps two distinct signals:

1. Operational telemetry
   - health, readiness, metrics, service logs
   - used for service reliability and diagnosis

2. Safety and business audit trail
   - structured audit events in the API data model
   - used for patient-safety review, admin review, and workflow reconstruction

This separation matters because a healthy process does not imply a safe patient outcome, and a safe blocked patient response may still appear as an operational success.

## Alerting priorities

### P1

- API readiness failure
- red-path workflow ingestion failure
- repeated bridge dispatch failures on red tasks
- bedside runtime unavailable while emergency fallback is not demonstrably preserved

### P2

- sustained workflow internal errors
- bridge manual-export directory unavailable
- operator apps unhealthy during demo or pilot sessions
- simulator or approved adapter connectivity loss during rehearsal or shadow-mode runs

### P3

- elevated validation errors
- repeated token or configuration mistakes in admin or dashboard surfaces
- missing metrics scrape or synthetic check coverage

## Manual diagnosis path

The first operational check sequence should be:

1. `bash infra/deployment/check-stack.sh`
2. inspect `/ready` on API, workflow, bridge, and integration simulator
3. inspect `/metrics` for request, error, and degraded counters
4. inspect admin and nurse dashboards for explicit fallback banners
5. inspect audit events for safety-path confirmation

## Known gaps

- no distributed tracing backend yet
- no centralized log shipping yet
- no alert manager configuration yet
- app-level metrics are synthetic only
- bedside hardware telemetry is still simulator-first, not fleet-wide
