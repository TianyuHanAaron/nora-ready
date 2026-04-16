# Contracts

Shared contracts for NORA events and service boundaries.

Canonical format:

- JSON Schema Draft 2020-12.

Current schemas:

- `schemas/bedside-input-event.schema.json`
- `schemas/patient-utterance.schema.json`
- `schemas/structured-request.schema.json`
- `schemas/zone-decision.schema.json`
- `schemas/patient-response-decision.schema.json`
- `schemas/nurse-task.schema.json`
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
- Patient-facing responses must come from `PatientResponseDecision`.
- Bridge commands must produce `BridgeDeliveryResult`.
