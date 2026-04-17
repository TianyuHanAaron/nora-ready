# API Service

Production backend foundation for NORA's operator-facing and operational APIs.

Framework choice:

- Fastify for HTTP transport and operational endpoints.
- Apollo Server for GraphQL operator workflows.
- Drizzle ORM for PostgreSQL schema ownership.
- Zod for runtime request validation.

Why this split:

- GraphQL is the right shape for nurse dashboard, admin console, queue views, and audit search.
- REST is the right shape for health checks, readiness checks, metrics, device ingress, bridge callbacks, and audit ingress.

Initial responsibilities:

- Hospital, ward, room, bed, and device registry.
- Patient session state.
- Bedside request intake.
- Zone decision and bedside response decision persistence.
- Nurse task workflow.
- Bridge delivery tracking.
- Audit event persistence and retrieval.
- Escalation policy configuration.

Current implementation:

- Dedicated `services/workflow` package.
- API bedside ingress now hands off to the workflow package before persistence.
- Workflow decisions now include:
  - structured request assessment
  - zone decision assessment
  - safety disposition
  - workflow-owned request lifecycle state
  - derived bedside response decision with `responseClass`, `templateKey`, `displayText`, and optional `speechText`
  - nurse-task payload
- The preferred software-prototype path uses the Python edge AI safety service over HTTP.
- An in-process stub safety client remains available for isolated local fallback and tests.

Bedside output contract:

- `requestState`: workflow-owned bedside lifecycle state such as `received`, `nurse_notified`, or `escalated`
- `responseClass`: bounded NORA v1 output class such as `REQUEST_RECEIVED` or `EMERGENCY_ESCALATED`
- `templateKey`: approved catalog key from `@nora/message-catalog`
- `displayText`: rendered patient-facing text
- `speechText`: optional spoken variant, reusing the same approved template family

The API now persists approved announcement history as first-class data rather than treating bedside text as an ephemeral side effect.

Run locally:

```bash
pnpm install
pnpm --dir services/api dev
```

Run the workflow service directly:

```bash
pnpm --dir services/workflow dev
```

Bootstrap demo data:

```bash
pnpm --dir services/api seed:demo
```

Mint a local operator token:

```bash
pnpm --dir services/api token:operator nurse NORA-DEMO WARD-A
```
