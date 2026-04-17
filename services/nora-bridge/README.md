# NORA Bridge

Adapter-based retrofit delivery service for approved hospital workflow channels.

Responsibilities:

- Deliver structured nurse tasks through approved adapters only.
- Enforce idempotency keys, retries, failed-delivery handling, and audit emission.
- Preserve deterministic fallback behavior for red-zone delivery failures.
- Avoid direct EHR writeback in v1.
- Consume workflow-oriented commands that carry request state, zone, and optional approved announcement metadata.

Key adapters:

- `dashboard`: nurse dashboard delivery or approved operator queue.
- `webhook`: approved REST webhook target.
- `mock_nurse_call`: simulator for nurse-call retrofit story and demo flows.
- `hl7_fhir_placeholder`: reviewed pilot boundary stub only.
- `manual_export`: file-based handoff for early pilots and deterministic fallback.

Current bridge command vocabulary:

- `queue_nurse_task`
- `update_nurse_task_status`
- `trigger_emergency_escalation`
- `complete_nurse_task`
- `record_device_degraded_mode`

Useful commands:

- `pnpm --dir services/nora-bridge test`
- `pnpm --dir services/nora-bridge demo`
- `pnpm --dir services/nora-bridge dev`
