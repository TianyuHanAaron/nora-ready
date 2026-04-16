# Stack Decision Record

Status: Draft v0.1  
Owner: Architecture  
Last updated: 2026-04-15

This file records the major stack choices from Step 6 so future changes are deliberate.

## ADR-001: TypeScript Plus Python, Not One Language

Decision:

Use TypeScript for product apps and workflow services. Use Python for edge AI safety and evals.

Reason:

NORA needs both strong product engineering and strong AI/edge tooling. Forcing all code into one language would make either the UI/services or AI layer weaker.

Consequences:

- Contracts must be language-neutral.
- Contract tests become mandatory.
- JSON Schema becomes the canonical service boundary format.

## ADR-002: Node 24 LTS For Production

Decision:

Use Node 24 LTS for TypeScript services and apps.

Reason:

Node's official release guidance says production applications should use Active or Maintenance LTS releases. Node 24 is Active LTS as of this decision date.

Consequences:

- Local Node 25 should not be used for production verification.
- CI should pin Node 24.

## ADR-003: Python 3.12 For Edge AI

Decision:

Use Python 3.12 for edge AI and evals.

Reason:

Python 3.12 is supported and likely to have broader compatibility with AI serving libraries than the newest Python release. The local machine already has Python 3.12.

Consequences:

- Do not upgrade to Python 3.14 until NeMo, ONNX, vLLM, and model tooling compatibility is verified.

## ADR-004: Fastify For TypeScript Services

Decision:

Use Fastify for `services/api`, `services/workflow`, `services/nora-bridge`, and `services/integration-sim`.

Reason:

Fastify is explicit, performant, schema-friendly, and avoids excessive framework magic.

Consequences:

- The team must keep service boundaries disciplined.
- Dependency injection and module structure will be implemented simply rather than through NestJS conventions.

## ADR-005: FastAPI For Edge AI Safety

Decision:

Use FastAPI for `services/edge-ai-safety`.

Reason:

FastAPI is Python-native, type-hint friendly, OpenAPI-compatible, and production-ready. It fits the AI service and model-adapter ecosystem.

Consequences:

- Python service contracts must match canonical JSON Schema.
- Pydantic models must be contract-tested.

## ADR-006: PostgreSQL Plus Transactional Outbox

Decision:

Use PostgreSQL as durable source of truth and implement transactional outbox for critical events.

Reason:

Bridge delivery, audit, and nurse workflow events cannot be lost if a worker crashes.

Consequences:

- Redis-compatible queue is not the source of truth.
- Workers must be idempotent.

## ADR-007: NeMo Is Orchestration, Broker Is Authority

Decision:

Use NVIDIA NeMo Guardrails for input/dialog/output/execution orchestration where useful, but keep deterministic NORA broker as final authority.

Reason:

NeMo is valuable for programmable rails, but NORA-specific patient-safety policy must remain auditable and deterministic.

Consequences:

- NeMo failures must not disable safety.
- Broker tests are mandatory.

## ADR-008: No Single LLM Lock-In Yet

Decision:

Do not hard-lock the commercial product to one generator model before evaluation.

Reason:

Hospital procurement trust, hardware availability, safety performance, multilingual performance, and latency must be evaluated.

Preferred starting point:

- Gemma-family local generator candidates.
- Safety-classifier adapters for ShieldGemma, Llama Guard, and Prompt Guard.

Consequences:

- Edge AI service must use model adapters.
- Safety evals decide model promotion.

