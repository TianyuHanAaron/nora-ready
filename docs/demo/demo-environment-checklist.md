# Demo Environment Checklist

Status: Draft v0.1
Owner: Demo + Platform + Product
Last updated: 2026-04-16

## Goal

Make the current demo package reproducible, honest, and resilient before the room opens.

## Required assets

- laptop with Node and Python environment already validated
- browser with bedside and nurse tabs ready
- terminal window sized for readable command output
- local copy of:
  - `docs/demo/global-demo-script.md`
  - `docs/demo/failure-mode-demo-plan.md`
  - `docs/demo/judge-technical-talking-points.md`

## Minimum command set

- `pnpm demo:global`
- `pnpm demo:surfaces`

Optional:

- `pnpm demo:global -- --check-stack`
- `pnpm demo:global -- --seed-api`
- `pnpm demo:surfaces -- --admin`

## Browser targets

- `http://127.0.0.1:3000`
- `http://127.0.0.1:3001`
- optional `http://127.0.0.1:3002`

## Go / no-go checks

### Green

- preflight passes
- bedside UI opens
- nurse dashboard opens
- bridge demo prints delivery and fallback
- hardware simulator prints buffering and replay

### Amber

- API-backed mode is unavailable but demo-mode surfaces work
- stack health check is skipped because no local stack is running
- admin console is unavailable but not needed for the main story

### Red

- preflight cannot complete
- bedside and nurse surfaces both fail
- operator does not have backup outputs ready

If red, do not improvise a live systems demo. Use the docs-and-evidence fallback.

## Environment assumptions by mode

### Demo-mode surfaces

- no API token required
- explicit demo mode is acceptable
- this is the preferred global-demo default

### Live API-backed surfaces

- `NORA_API_BASE_URL` or `NORA_API_GRAPHQL_URL` configured correctly
- `NORA_OPERATOR_BEARER_TOKEN` valid
- `DATABASE_URL` available if seeded persistence is being shown

## Terminal layout

- one clean terminal for commands
- one backup terminal with prior passing outputs
- keep the latest bridge and hardware outputs visible in scrollback

## Human-only rehearsal items

- rehearse the 20-second opening
- rehearse the blocked medical question line
- rehearse the transition from bedside UI to nurse dashboard
- rehearse the final pilot close
- rehearse the sentence used if demo mode must replace live mode

## Backup artifacts to keep ready

- `apps/demo-control/scenarios/global-demo-scenarios.json`
- latest safety eval report in `evals/safety-harness/reports/`
- bridge demo output already captured
- hardware simulator output already captured

## Honesty rules

- if a surface is in demo mode, say so
- if a command is pre-recorded or pre-run, say so
- if a feature is simulator-backed, say so
- never claim hospital deployment readiness beyond the repo evidence
