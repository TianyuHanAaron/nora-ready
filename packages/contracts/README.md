# Contracts

Shared contracts for NORA events and service boundaries.

Canonical format:

- JSON Schema Draft 2020-12.

Current schemas:

- `schemas/bedside-input-event.schema.json`
- `schemas/bedside-request-created.schema.json`
- `schemas/patient-utterance.schema.json`
- `schemas/structured-request.schema.json`
- `schemas/zone-decision.schema.json`
- `schemas/safety-decision-recorded.schema.json`
- `schemas/patient-response-decision.schema.json`
- `schemas/nurse-task.schema.json`
- `schemas/nurse-task-created.schema.json`
- `schemas/nurse-task-status-updated.schema.json`
- `schemas/patient-announcement-emitted.schema.json`
- `schemas/emergency-escalation-triggered.schema.json`
- `schemas/device-degraded-mode-entered.schema.json`
- `schemas/bridge-command.schema.json`
- `schemas/bridge-delivery-result.schema.json`
- `schemas/device-health-event.schema.json`
- `schemas/audit-event.schema.json`
- `schemas/safety-evaluation-case.schema.json`

Example flows:

- `examples/green/full-flow.json`
- `examples/amber/full-flow.json`
- `examples/red/full-flow.json`

Validate:

```bash
pnpm contracts:validate
```

Rules:

- Every AI-assisted decision must create an audit event.
- Events should include stable IDs and idempotency keys where delivery is involved.
- Avoid unnecessary patient information in operational events.
- Patient-facing bedside output must come from approved announcement events and their bounded `PatientResponseDecision`.
- `PatientResponseDecision` is now modeled as `responseClass`, `templateKey`, `displayText`, and optional `speechText`, not freeform candidate prose.
- Workflow-facing events should transport request state, zone, response class, template key, explicit emergency flag fields, and structured summaries rather than raw freeform bedside wording.
- Nurse-facing emergency display must use `emergencyFlag`, not infer a flag from `zone`, `requestCategory`, or `recommendedAction`.
- Red staff-review events can have `emergencyFlag: false`; red does not automatically mean emergency-flagged in the dashboard product surface.
- Bridge commands must produce `BridgeDeliveryResult`.
