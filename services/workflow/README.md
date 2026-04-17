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
- Supports both:
  - an HTTP safety client for the software-ready edge safety path
  - an in-process stub safety client for fallback development and targeted tests
- Owns the deterministic request lifecycle state machine:
  - `received`
  - `nurse_notified`
  - `confirmed`
  - `in_progress`
  - `staff_on_the_way`
  - `completed`
  - `escalated`
  - `degraded`
- Can also run as a standalone local Fastify service for future service-boundary hardening.

The workflow layer is now the source of truth for bedside status. Safety clients return structured request and policy decisions, while workflow maps request state to bounded response classes, approved template keys, bridge intent, and audit actions. The workflow layer does not own freeform bedside wording; it selects bounded response classes and approved template keys, and the shared message catalog resolves the final bedside copy.

Preferred software-ready runtime:

- `WORKFLOW_EXECUTION_MODE=edge_ai_http`
- `NORA_EDGE_AI_SAFETY_URL=http://127.0.0.1:4020`
