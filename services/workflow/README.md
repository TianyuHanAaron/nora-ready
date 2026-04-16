# Workflow Service

Request lifecycle and task orchestration service.

Responsibilities:

- Convert structured requests into nurse-visible tasks.
- Apply escalation policy.
- Maintain request and task lifecycle state.
- Coordinate bridge delivery and audit events.

This service should stay deterministic. AI outputs should arrive as explicit inputs through a safety-client interface, not as hidden decision makers.

Current implementation slice:

- Provides a real `@nora/workflow` package.
- Exposes a workflow orchestrator used by the API.
- Exposes a stub safety client that produces:
  - structured request draft
  - zone decision draft
  - patient response draft
  - nurse task draft
- Can also run as a standalone local Fastify service for future service-boundary hardening.
