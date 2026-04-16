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
- Zone decision and patient response decision persistence.
- Nurse task workflow.
- Bridge delivery tracking.
- Audit event persistence and retrieval.
- Escalation policy configuration.

Step 9 deliverables:

- Fastify + Apollo server skeleton.
- `/health`, `/ready`, `/metrics`.
- `/device/events`, `/bridge/events`, `/audit/events`.
- Initial GraphQL schema.
- Initial PostgreSQL schema and migration.
- Vitest coverage for health/readiness and GraphQL boot flow.

Step 10 deliverables:

- Operator JWT auth boundary for GraphQL nurse workflows.
- Shared-token machine auth for device, bridge, and audit ingress.
- Seed/bootstrap script for a demo hospital, ward, bed, and bedside device.
- Persisted bedside ingress path with conservative fallback routing.
- Nurse-task GraphQL query model backed by PostgreSQL.
- Audit-event writes for intake, routing, and task creation.

Workflow handoff slice deliverables:

- Dedicated `services/workflow` package.
- API bedside ingress now hands off to the workflow package before persistence.
- Workflow decisions now include:
  - structured request draft
  - zone decision draft
  - patient-response decision draft
  - nurse-task draft
- A stub safety client is used in-process for now, but the API boundary is ready for a future edge AI safety client.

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
