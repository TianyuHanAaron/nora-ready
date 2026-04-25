# Production Technical Stack

Status: Draft v0.1  
Owner: Architecture and Engineering  
Last updated: 2026-04-15

This document locks the initial production technical stack for NORA. The stack is designed for a commercial pilot, not just a hackathon demo.

## Stack Decision Summary

NORA will use a two-language production stack:

- TypeScript for web apps, workflow, bridge, backend API, shared contracts, and UI.
- Python for edge AI safety, model adapters, NeMo Guardrails integration, and safety evaluation tooling.

This is deliberate. TypeScript gives one typed application layer across dashboards, contracts, bridge, and workflow. Python is kept where the AI, model-serving, ONNX, NeMo, and safety-evaluation ecosystem is strongest.

## Locked Runtime Versions

| Layer | Decision | Reason |
| --- | --- | --- |
| Node.js | Node 24 LTS | Official Node guidance says production applications should use Active or Maintenance LTS releases. Node 24 is Active LTS as of this decision date. |
| Package manager | pnpm 10 | Fast monorepo installs, workspace support, deterministic lockfile. |
| Python | Python 3.12 | Strong compatibility target for FastAPI, NeMo, ONNX Runtime, vLLM-related tooling, and edge AI libraries. |
| Python package manager | uv | Fast dependency resolution and repeatable Python environments. |
| Database | PostgreSQL 18 target for containers, PostgreSQL-compatible managed service for pilot | Durable relational data, audit trail, transactional outbox, strong ecosystem. |
| Cache/queue | Redis-compatible service | Queueing, retry coordination, ephemeral locks, short-lived cache. |
| Local orchestration | Docker Compose | Repeatable local and demo stack before Kubernetes or managed deployment. |

Local machine note:

- Current local Node is `v25.8.1`, which is not the production target.
- Use Node 24 LTS for implementation and CI.
- Current local Python is `3.12.7`, which matches the Python production target range.

## Repository Tooling

Chosen:

- `pnpm` workspaces.
- `turbo` task orchestration.
- TypeScript strict mode.
- ESLint and Prettier for TypeScript formatting/linting.
- Ruff for Python linting/formatting.
- mypy or Pyright for Python type checking once the Python service typing gate is added.
- Vitest for TypeScript unit tests.
- Playwright for end-to-end app tests.
- pytest for Python tests and safety eval runners.

Not chosen yet:

- Kubernetes. Use Docker Compose first; Kubernetes is post-pilot or enterprise deployment.
- Nx. Turborepo is enough for the initial monorepo.
- Bazel. Too heavy for this stage.

## Web App Stack

Applies to:

- `apps/bedside-ui`
- `apps/nurse-dashboard`
- `apps/admin-console`
- `apps/demo-control`

Chosen:

- Next.js with App Router.
- React with TypeScript.
- CSS variables and component-level styling.
- Radix-style accessible primitives where useful.
- Playwright for end-to-end flows.
- Vitest for component and state logic tests.

Design constraints:

- Bedside UI must be simple, large-target, accessible, and safe under stress.
- Nurse dashboard must be operational workflow software, not a free-form chat interface.
- Patient-facing text must come from `packages/safety-policy` and broker-approved response decisions.
- Nurse-facing AI-generated text must be labeled AI-assisted.

Why Next.js:

- Strong React production framework.
- Supports App Router, server/client boundaries, route handlers, testing guidance, and self-hosting paths.
- Good fit for hospital-controlled deployment when containerized.

Not chosen:

- React Native for v1. It can come later if nurse handheld deployment becomes critical.
- Native iOS/Android apps. Too slow for the first commercial pilot.
- A generic free-form chat UI framework. Wrong product shape.

## TypeScript Service Stack

Applies to:

- `services/api`
- `services/workflow`
- `services/nora-bridge`
- `services/integration-sim`

Chosen:

- TypeScript on Node 24 LTS.
- Fastify for HTTP APIs and service endpoints.
- Zod for request validation in TypeScript services.
- JSON Schema as the cross-language contract format.
- Drizzle ORM for PostgreSQL access.
- PostgreSQL transactional outbox for critical events and bridge delivery.
- BullMQ with Redis-compatible backend for asynchronous jobs where loss can be recovered from durable state.

Why Fastify instead of NestJS:

- Less framework magic.
- Easier to audit route behavior.
- Good performance.
- Good schema-driven API approach.
- Lower boilerplate for a small team.

Why transactional outbox:

- Bridge delivery and audit-critical events must not disappear if a worker crashes.
- Redis queues are useful, but durable safety-critical events should be backed by PostgreSQL state.

Not chosen:

- Serverless-first architecture. Hospital pilots need local/edge/hospital-controlled deployment.
- Firebase/Supabase as core backend. Useful for prototypes, not the target commercial architecture.
- Direct EHR writeback in v1.

## Edge AI Safety Stack

Applies to:

- `services/edge-ai-safety`
- `evals/safety-harness`
- `evals/red-team`
- `evals/multilingual`

Chosen:

- Python 3.12.
- FastAPI for edge AI service API.
- Pydantic v2 models for Python validation.
- ONNX Runtime for lightweight local classifiers where possible.
- Transformers-compatible adapters for safety classifiers.
- NVIDIA NeMo Guardrails as optional orchestration for input, dialog, output, and execution rails.
- vLLM as optional GPU-backed structured-output runtime for larger local LLM deployment.
- llama.cpp or Ollama as demo/dev local model runners only, not the final safety authority.

Safety model adapter targets:

- Prompt injection and jailbreak detector: Meta Llama Prompt Guard 2 adapter candidate.
- Input/output safety classifier: Google ShieldGemma adapter candidate.
- Output safety classifier alternative: Meta Llama Guard adapter candidate.
- NORA-specific policy classifier: custom fine-tuned or rules-plus-classifier model after evaluation data exists.

Generation model stance:

- NORA should not lock the commercial product to a single LLM before safety evals.
- Google Gemma-family local models are the preferred first generator candidate because of procurement trust and open-weight availability.
- The generator only proposes structured extraction or response candidates.
- The deterministic NORA broker remains final authority.

Not chosen:

- Qwen as default commercial model. It may be technically strong, but buyer trust concerns in Western hospital procurement make it a poor default.
- Cloud-only LLM dependency. Emergency, red-zone, and patient-facing safety behavior must work without live cloud model dependency.
- Regex-only guardrails. Regex may support deterministic red flags, but it is not the core production harness.

## Contract Stack

Applies to:

- `packages/contracts`

Chosen:

- Canonical JSON Schema for cross-language events.
- TypeScript Zod validators generated from or aligned with schemas.
- Python Pydantic models generated from or aligned with schemas.
- Contract tests that run in both TypeScript and Python.

Initial contracts:

- `BedsideInputEvent`
- `PatientUtterance`
- `StructuredRequest`
- `ZoneDecision`
- `PatientResponseDecision`
- `NurseTask`
- `BridgeCommand`
- `BridgeDeliveryResult`
- `DeviceHealthEvent`
- `AuditEvent`
- `SafetyEvaluationCase`

Reason:

- NORA has multiple languages and services. Contracts must be language-neutral.
- JSON Schema maps cleanly to OpenAPI, FastAPI, TypeScript validators, and safety eval fixtures.

## Data Stack

Chosen:

- PostgreSQL for durable state.
- Redis-compatible service for queue/cache/locks.
- Local encrypted device buffer for temporary offline events.
- No raw audio storage by default.

PostgreSQL responsibilities:

- Hospital, ward, room, bed, device records.
- Patient session records.
- Bedside requests.
- Zone decisions.
- Patient response decisions.
- Nurse tasks.
- Bridge delivery states.
- Escalation policy.
- Audit events.
- Transactional outbox.

Redis-compatible responsibilities:

- Queue coordination.
- Short-lived locks.
- Retry scheduling.
- Cache for non-critical derived data.

Data rule:

- If losing it would harm auditability or care workflow, store it durably in PostgreSQL first.

## Device And Embedded Stack

Applies to:

- `device/nora-agent`
- `device/kiosk`
- `device/watchdog`
- `device/hardware-sim`

Chosen:

- Embedded Linux target.
- Python or TypeScript agent after prototype constraints are known.
- systemd service units for production Linux deployment.
- Kiosk browser for bedside UI.
- Local offline buffer.
- Health reporter.
- Watchdog process.
- GPIO abstraction for physical button simulation and later hardware integration.

Prototype hardware:

- Demo: laptop, tablet, or Raspberry Pi-class simulator.
- Serious edge demo: x86 mini PC or NVIDIA Jetson-class device depending on local model requirements.
- Commercial pilot: industrial Linux device or hospital-approved tablet/terminal.

Device rule:

- Bedside device remains simple. Heavy AI belongs on ward edge or hospital-controlled infrastructure first.

## Observability Stack

Chosen:

- OpenTelemetry instrumentation.
- Structured JSON logs.
- Prometheus-compatible metrics.
- Grafana dashboards for local/demo/pilot.
- Correlation IDs across bedside, edge AI, workflow, bridge, dashboard, and audit.

Required traces:

- Request capture to nurse task.
- Safety classification.
- Broker decision.
- Bridge delivery.
- Device health.
- Offline replay.

Required metrics:

- Unsafe response blocked.
- Zone counts.
- Bridge delivery success/failure.
- AI unavailable fallback.
- Device health state.
- Offline buffer size.
- Request-to-task latency.
- Audit write failures.

## Security Stack

Chosen:

- OIDC-compatible staff authentication.
- Keycloak as first self-hosted pilot identity provider if no hospital IdP is available.
- Device enrollment tokens.
- Role-based access control.
- Signed bridge webhooks where supported.
- Secret management through environment-specific secret stores.
- No real PHI in development fixtures.

Initial roles:

- Nurse.
- Charge nurse.
- Ward admin.
- Technical admin.
- Auditor.
- Service account.

## CI And Quality Stack

Chosen:

- GitHub Actions.
- pnpm lint/typecheck/test for TypeScript.
- uv + pytest for Python.
- Contract tests.
- Safety evals.
- Docker image builds.
- Secret scanning and dependency checks.

Required CI gates before demo:

- TypeScript typecheck.
- Python tests.
- Contract validation.
- Safety eval smoke suite.
- Docker Compose config validation.

Required CI gates before pilot:

- Full safety eval suite.
- Playwright demo-flow tests.
- Bridge failure tests.
- Device offline/replay tests.
- Security scanning.
- Dependency audit.

## Local Development Stack

Chosen:

- Docker Compose for local stack.
- PostgreSQL container.
- Redis-compatible container.
- API container.
- Workflow container.
- Edge AI safety container.
- NORA Bridge container.
- Integration simulator container.
- Bedside UI and nurse dashboard dev servers.

Local development must support:

- No live cloud LLM.
- Stubbed safety classifiers.
- Stubbed local generator.
- Deterministic demo cases.
- Safety eval runner.

## Architecture Decisions Locked By This Step

1. Use TypeScript for apps, contracts, API, workflow, bridge, and simulator.
2. Use Python for edge AI safety and evals.
3. Use Node 24 LTS, not local Node 25, for production and CI.
4. Use Python 3.12 for AI/edge compatibility.
5. Use PostgreSQL as the durable source of truth.
6. Use Redis-compatible service only for queue/cache/locks, not as the source of truth.
7. Use Docker Compose before Kubernetes.
8. Use JSON Schema as canonical contract format.
9. Use NeMo Guardrails as orchestration, not final authority.
10. Use deterministic NORA broker as final patient-response authority.
11. Prefer Gemma-family local generator candidates, but do not hard-lock to one LLM before evals.
12. Do not use cloud-only LLM dependency for safety-critical patient behavior.

## Deliberate Deferrals

Deferring these prevents architecture bloat:

- Kubernetes.
- Native mobile apps.
- Full EHR integration.
- Certified nurse-call replacement.
- Camera monitoring.
- Predictive deterioration.
- Billing.
- Production hardware enclosure.
- Full device fleet management.

## Official References Checked

- Node.js release guidance: https://nodejs.org/en/about/previous-releases
- Python release status: https://www.python.org/downloads/
- Next.js docs: https://nextjs.org/docs
- FastAPI docs: https://fastapi.tiangolo.com/
- PostgreSQL current docs: https://www.postgresql.org/docs/current/
- Redis docs: https://redis.io/docs/latest/
- Docker Compose docs: https://docs.docker.com/compose/
- GitHub Actions docs: https://docs.github.com/en/actions
- NVIDIA NeMo Guardrails docs: https://docs.nvidia.com/nemo/guardrails/latest/about/overview.html
- ONNX Runtime docs: https://onnxruntime.ai/docs/
- vLLM structured outputs docs: https://docs.vllm.ai/en/latest/features/structured_outputs/
- Google ShieldGemma docs: https://ai.google.dev/gemma/docs/shieldgemma
- Meta Llama Prompt Guard 2 model card: https://huggingface.co/meta-llama/Llama-Prompt-Guard-2-22M
