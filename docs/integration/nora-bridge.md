# NORA Bridge

Status: Draft v0.1
Owner: Integration Engineering
Last updated: 2026-04-15

## Purpose

NORA Bridge is the retrofit delivery layer between internal NORA workflow events and approved hospital workflow channels. It exists to make commercial pilots plausible without requiring a hospital to replace certified nurse-call infrastructure.

Bridge consumes canonical `BridgeCommand` and `NurseTask` data, delivers through adapter-specific channels, and emits auditable `BridgeDeliveryResult` and `AuditEvent` records.

## Scope

Included in v1:

- Adapter-based delivery abstraction.
- REST webhook delivery.
- Nurse dashboard delivery.
- Mock nurse-call simulator delivery.
- HL7/FHIR placeholder adapter as a pilot boundary stub.
- Manual export/file handoff for early pilots.
- Idempotency enforcement.
- Retry and failed-delivery handling.
- Red-zone deterministic fallback.
- Integration simulator support for global demo evidence.

Explicitly excluded in v1:

- Direct EHR writeback.
- Claims of universal nurse-call compatibility.
- Bypassing hospital-approved interfaces.
- Replacing certified nurse-call equipment.
- Autonomous emergency workflow outside approved channels.

## Implemented service layout

```txt
services/nora-bridge/
  src/
    adapters.ts
    audit.ts
    bridge.ts
    contracts.ts
    demo.ts
    server.ts
  examples/
    green-bridge-command.json
    amber-bridge-command.json
    red-bridge-command.json
  tests/bridge.test.ts

services/integration-sim/
  src/
    server.ts
    state.ts
    types.ts
  tests/integration-sim.test.ts
```

## Adapter model

Implemented adapters:

1. `dashboard`
   - Sends task payloads to a dashboard endpoint when configured.
   - Falls back to an in-memory stub when no URL is provided.
   - Intended for NORA nurse dashboard or approved operator inbox.

2. `webhook`
   - Sends JSON payloads to an approved REST webhook.
   - Uses only structured contract-backed data.
   - Suitable for hospital-approved middleware or paging adapters.

3. `mock_nurse_call`
   - Sends JSON payloads to the integration simulator mock nurse-call channel.
   - Demonstrates retrofit story without claiming live vendor compatibility.

4. `hl7_fhir_placeholder`
   - Does not connect to live EHR or production integration engines.
   - Returns a `skipped` delivery result with placeholder metadata.
   - Exists to document the future boundary and keep EHR writes out of v1.

5. `manual_export`
   - Writes a reviewed JSON export file for operator handoff.
   - Supports early pilots where approved digital integration is not yet available.
   - Acts as the deterministic red fallback path when primary delivery fails.

## Delivery lifecycle

1. Validate `BridgeCommand` and `NurseTask` against service-side schemas aligned to `packages/contracts/schemas/`.
2. Reject mismatched `nurseTaskId` or `correlationId` pairs.
3. Check `idempotencyKey` cache.
4. Emit `bridge_delivery_attempted` audit event.
5. Deliver via configured adapter.
6. Produce a `BridgeDeliveryResult` with one of:
   - `delivered`
   - `retrying`
   - `failed`
   - `dead_letter`
   - `skipped`
7. Emit `bridge_delivery_result` audit event.
8. For red-zone failures, attempt deterministic fallback through `manual_export`.
9. Cache final outcome by `idempotencyKey` for safe replay.

## Idempotency

Rules implemented:

- `BridgeCommand.idempotencyKey` is mandatory.
- Repeated dispatch of the same key returns the original outcome.
- Duplicate redelivery to downstream adapters is suppressed.
- The simulator test suite verifies duplicate suppression.

## Retry policy

Default service policy:

- `maxAttempts: 3`
- Backoff schedule: 1000 ms, 5000 ms

Current implementation performs retry attempts within the bridge service execution path and records each retrying result in the delivery log. A production pilot can replace this with Redis-backed queue scheduling without changing adapter contracts.

## Failed delivery and dead-letter handling

Non-red failures:

- Final status becomes `failed`.
- Error code and message are preserved on the result.
- Audit trail records the failure.

Red failures:

- Final primary result becomes `dead_letter`.
- Bridge immediately attempts `manual_export` fallback.
- If fallback succeeds, the care team still receives a deterministic export artifact.
- If fallback fails, fallback result also becomes `dead_letter`.

This preserves the design rule that emergency or red-zone escalation must not depend on the success of one networked adapter path.

## Audit model

For every adapter dispatch, bridge emits:

- `bridge_delivery_attempted`
- `bridge_delivery_result`

Audit event metadata includes:

- adapter type
- attempt count
- nurse task ID
- zone
- bridge command ID
- error code and message when present

Safety impact is mapped from task zone:

- green -> `green`
- amber -> `amber`
- red -> `red`

## Simulator behavior

`services/integration-sim` provides:

- `POST /sim/dashboard`
- `POST /sim/webhook`
- `POST /sim/mock-nurse-call`
- `GET /sim/timeline`
- `POST /sim/failures`
- `POST /sim/reset`

The simulator can inject transient or persistent failures per channel. This supports:

- demo evidence
- retry verification
- fallback verification
- operator training
- pre-pilot runbooks

## Example commands

Example bridge commands live in:

- `services/nora-bridge/examples/green-bridge-command.json`
- `services/nora-bridge/examples/amber-bridge-command.json`
- `services/nora-bridge/examples/red-bridge-command.json`

These examples preserve canonical contract fields and demonstrate dashboard, webhook, and mock nurse-call delivery paths.

## Demo and verification commands

```bash
pnpm --dir services/integration-sim test
pnpm --dir services/nora-bridge test
pnpm --dir services/nora-bridge typecheck
pnpm --dir services/nora-bridge demo
```

Demo output shows:

- green delivered to dashboard simulator
- amber delivered to webhook simulator
- red failing on mock nurse-call and falling back to manual export

## Productionization notes for hospital pilots

Before a live hospital pilot, the following must be completed:

- Replace in-memory idempotency cache with Redis or database-backed persistence.
- Persist delivery logs and audit events through the API/PostgreSQL boundary.
- Add authenticated outbound webhook support and hospital-approved network allowlists.
- Add adapter-specific credential handling and secret rotation.
- Add vendor-specific payload transformations only after pilot approval.
- Add operational alerting for failed and dead-letter deliveries.
- Validate downtime and rollback procedures with hospital IT and nursing leadership.
- Review red fallback workflow with site-specific policy owners.
