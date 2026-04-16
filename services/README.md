# Services

Backend and edge services live here.

Primary owner: Backend, Workflow, Integration, and Safety Engineering

Owned services:

- `api/`: durable backend API and persistence boundary.
- `workflow/`: request lifecycle, escalation, and task orchestration.
- `edge-ai-safety/`: safety-gated AI understanding and response pipeline.
- `nora-bridge/`: integration adapters for hospital workflows.
- `integration-sim/`: nurse-call, paging, webhook, and hospital integration simulator.

Rules:

- Services exchange typed events from `packages/contracts/`.
- Every externally visible decision emits an audit event.
- The edge AI safety service must fail closed.

Next steps:

- Keep contract changes explicit and versioned before increasing service coupling.
- Use `edge-ai-safety/` and `workflow/` to define the first safe vertical slice before adding new service surface area.
- Treat `integration-sim/` as a proving ground for retrofit delivery, not as evidence of universal nurse-call compatibility.

