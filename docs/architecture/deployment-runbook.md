# Deployment Runbook

Status: Draft v0.1  
Owner: Platform and Reliability  
Last updated: 2026-04-16

## Purpose

This runbook defines the current deployment story for NORA across demo, pilot staging, and ward-edge assumptions. It is designed to satisfy a serious technical reviewer without pretending the system is already at hospital-production maturity.

## Deployment assets

- local dependency stack: `compose.yaml`
- demo stack: `infra/deployment/demo-compose.yaml`
- pilot staging stack: `infra/deployment/pilot-staging-compose.yaml`
- ward-edge assumptions: `infra/deployment/ward-edge-compose.yaml`
- environment templates: `infra/deployment/env/*.env.example`
- stack verification: `infra/deployment/check-stack.sh`

## Environment assumptions

### Local development

- uses root `compose.yaml` for PostgreSQL and Redis
- developers run app and service processes directly
- safety defaults stay in stub mode

### Demo environment

- includes API, workflow, bridge, integration simulator, bedside UI, nurse dashboard, and admin console
- suitable for a single-machine or demo-LAN deployment
- requires a manually minted operator token for live dashboard/admin flows

### Pilot staging

- includes database, API, workflow, bridge, nurse dashboard, and admin console
- integration simulator is optional under the `simulation` profile
- used for rehearsal, shadow-mode testing, and operator validation

### Ward edge

- includes workflow and bridge deployment assumptions only
- assumes hospital application services are hosted elsewhere
- preserves local bridge fallback and health visibility at the ward edge

## Standard deployment sequence

### Demo

1. Copy `infra/deployment/env/demo.env.example` to a machine-local env file.
2. Replace placeholder secrets and tokens.
3. Validate the file:
   `docker compose -f infra/deployment/demo-compose.yaml --env-file <envfile> config`
4. Start the stack:
   `docker compose -f infra/deployment/demo-compose.yaml --env-file <envfile> up -d --build`
5. Run:
   `bash infra/deployment/check-stack.sh`
6. Confirm:
   - API readiness is healthy
   - workflow, bridge, and simulator readiness are healthy
   - bedside, nurse, and admin app health routes respond

### Pilot staging

1. Copy `infra/deployment/env/pilot-staging.env.example` to a staging env file.
2. Replace all placeholder secrets.
3. Validate compose config.
4. Start the stack:
   `docker compose -f infra/deployment/pilot-staging-compose.yaml --env-file <envfile> up -d --build`
5. Run post-deploy HTTP checks.
6. Mint or inject operator tokens for staging operators.
7. Run a shadow-mode verification walkthrough before allowing operator use.

### Ward edge

1. Copy `infra/deployment/env/ward-edge.env.example`.
2. Validate compose config.
3. Start:
   `docker compose -f infra/deployment/ward-edge-compose.yaml --env-file <envfile> up -d --build`
4. Confirm bridge manual-export storage is mounted and writable.
5. Validate workflow and bridge readiness from the edge node.

## Rollback strategy

Current rollback is image- and config-based, not canary-based.

Rollback rules:

- if `/ready` fails after deployment, stop exposing the changed service and revert to the previous image or previous env file
- if bridge dispatch fails for red-path scenarios, revert bridge changes first and preserve manual export fallback
- if operator apps fail but core API remains healthy, keep the patient-facing flow stable and roll back only the affected app
- if tokens or configuration are suspect, rotate secrets and regenerate tokens before redeploy

## Failure diagnosis checklist

### API not ready

- confirm PostgreSQL is healthy
- confirm `DATABASE_URL` is correct
- inspect `/metrics` for database reachability gauge

### Workflow not ready

- confirm the process started and the orchestrator loaded
- inspect `/metrics` for validation or internal error counters

### Bridge not ready

- confirm the manual export directory is writable
- inspect bridge metrics for request and error counters

### Dashboard or admin app shows fallback mode

- confirm `NORA_API_GRAPHQL_URL` is correct
- confirm `NORA_OPERATOR_BEARER_TOKEN` is valid
- confirm API `/ready` is healthy

### Bedside app falls back to degraded behavior

- confirm `NORA_API_BASE_URL` is correct
- confirm `NORA_MACHINE_SHARED_TOKEN` is correct
- confirm device assignment env vars are present

## Manual setup still required

- real operator token minting or future SSO integration
- site-specific secret injection
- physical bedside hardware smoke tests
- Python edge AI safety service deployment for non-stub modes
- hospital-specific network and firewall rules

## Deployment Baseline Acceptance

The current deployment baseline is acceptable when:

- CI enforces the critical quality path
- deployment files exist for demo, pilot staging, and ward-edge assumptions
- core services expose health, readiness, and metrics
- operator apps expose simple health routes
- rollback and diagnosis behavior are documented
