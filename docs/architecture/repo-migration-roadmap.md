# Repository Migration Roadmap

Status: Draft v0.1
Owner: Architecture and Engineering
Last updated: 2026-04-15

## Purpose

This roadmap describes how NORA should evolve from a clean production rebuild into a commercial-pilot-ready repository without reintroducing assumptions from the deleted demo app.

The roadmap is intentionally reversible. Each step adds one bounded capability, verifies it, and leaves a reviewable artifact behind.

## Clean Rebuild Confirmation

The repository should be treated as a greenfield production rebuild with these constraints:

- Product boundary comes from `docs/product/commercial-product-boundary.md`.
- Intended use comes from `docs/product/intended-use.md`.
- Safety constraints come from `docs/safety/safety-case.md`, `docs/safety/patient-response-policy.md`, and `docs/safety/hazard-analysis.md`.
- Architecture baseline comes from `docs/architecture/commercial-system-architecture.md`.
- Technical stack comes from `docs/architecture/technical-stack.md` and `docs/architecture/stack-decision-record.md`.
- Shared event shapes come only from `packages/contracts/schemas/` and the green, amber, and red examples.
- Local dependencies come from `compose.yaml`, `.env.example`, `Makefile`, and `infra/docker/`.

Do not search for, restore, or migrate any deleted demo application files. If functionality is needed, rebuild it inside the current bounded contexts.

## Target Repository Shape

```txt
nora/
├── apps/
│   ├── bedside-ui/
│   ├── nurse-dashboard/
│   ├── admin-console/
│   └── demo-control/
├── services/
│   ├── api/
│   ├── workflow/
│   ├── edge-ai-safety/
│   ├── nora-bridge/
│   └── integration-sim/
├── device/
│   ├── nora-agent/
│   ├── kiosk/
│   ├── watchdog/
│   └── hardware-sim/
├── packages/
│   ├── contracts/
│   ├── safety-policy/
│   ├── clinical-rules/
│   └── ui/
├── docs/
├── evals/
├── infra/
└── compose.yaml
```

## Roadmap Principles

1. Contracts before service coupling.
2. Safety policy before patient-facing behavior.
3. Deterministic workflow before UI polish.
4. Retrofit integration before vendor-specific claims.
5. Demo tooling must exercise production-like paths instead of bypassing them.
6. Every migration step must be independently testable and revertible.

## Migration Stages

### Stage 0: Repository Skeleton And Operating Rules

Objective:
Create the stable folder layout, ownership notes, root development conventions, and repository-level onboarding.

Commercial-pilot foundation:
- Root workspace configuration.
- Bounded-context folders and README ownership notes.
- Product, safety, and architecture references in root docs.

Final-demo scaffolding:
- None. Demo coordination now lives in committed docs, scripts, and scenario packs.

Reversible changes:
- Documentation and folder creation only.

Verification:
- Confirm required top-level folders exist.
- Confirm each top-level bounded context has a README.
- Review `README.md`, `.gitignore`, `.editorconfig`, and developer setup note.

### Stage 1: Shared Contracts And Audit Model

Objective:
Lock the only approved event schemas and examples before adding more service behavior.

Commercial-pilot foundation:
- `packages/contracts/` schemas.
- Event examples for green, amber, and red flows.
- Audit event model and event contract documentation.

Final-demo scaffolding:
- Demo fixtures may reuse the same schemas but cannot invent alternate shapes.

Reversible changes:
- Versioned schema additions with changelog notes.

Verification:
- Run `pnpm contracts:validate`.
- Validate example payloads against schemas.

### Stage 2: Deterministic Safety Policy Packages

Objective:
Represent non-LLM safety decisions in reusable packages before adding AI orchestration.

Commercial-pilot foundation:
- `packages/safety-policy/` for patient-response constraints.
- `packages/clinical-rules/` for deterministic escalation logic.

Final-demo scaffolding:
- Demo scenario helpers that call the same policy code.

Reversible changes:
- Additive policy rules behind documented version changes.

Verification:
- Unit tests for blocked diagnosis/prognosis, emergency keywords, and escalation mapping.
- Smoke test that no patient-facing response bypasses broker policy.

### Stage 3: Edge AI Safety Boundary

Objective:
Introduce the safety service as a strict boundary around model-assisted understanding.

Commercial-pilot foundation:
- `services/edge-ai-safety/` request normalization, attack detection, structured extraction, zone decision support, broker handoff, and audit emission.
- Explicit failure-closed behavior.

Final-demo scaffolding:
- Local mock model adapters and canned scenarios for predictable demos.

Reversible changes:
- Model providers and guardrail adapters remain behind interfaces.

Verification:
- `pytest` suite for green, amber, red, blocked medical advice, and prompt-injection paths.
- Health endpoint and degraded-mode checks.

### Stage 4: Workflow And Task Orchestration

Objective:
Convert safety outputs into deterministic nurse workflow.

Commercial-pilot foundation:
- `services/workflow/` lifecycle state machine.
- Deterministic escalation rules.
- Task ownership and acknowledgement transitions.

Final-demo scaffolding:
- Seed data and scenario loaders for repeatable timelines.

Reversible changes:
- New task states added only with contract review.

Verification:
- Service unit tests for lifecycle transitions.
- Integration tests with safety-service stubs.

### Stage 5: API, Persistence, And Audit Storage

Objective:
Persist hospitals, wards, beds, requests, tasks, bridge deliveries, and audit events behind a stable backend boundary.

Commercial-pilot foundation:
- `services/api/` REST and GraphQL boundaries.
- PostgreSQL schema and migrations.
- Role-aware access boundaries.

Final-demo scaffolding:
- Demo tenant seed data.
- Operator bootstrap scripts limited to local/demo environments.

Reversible changes:
- Database migrations remain forward-only and reviewable.

Verification:
- `pnpm test:api`
- Migration apply/check workflow.
- API smoke tests for health and event ingestion.

### Stage 6: NORA Bridge And Integration Simulator

Objective:
Show retrofit delivery without claiming universal compatibility.

Commercial-pilot foundation:
- `services/nora-bridge/` adapter interface, idempotency, retry, and delivery status tracking.
- `services/integration-sim/` for webhook, paging, and nurse-call simulation.

Final-demo scaffolding:
- Scripted failure modes, timed event playback, and judge-facing scenarios.

Reversible changes:
- Each integration adapter isolated behind a narrow contract.

Verification:
- Delivery contract tests.
- Retry/idempotency tests.
- Simulated outage and recovery smoke checks.

### Stage 7: Apps And Device Surfaces

Objective:
Build user interfaces only after the backend, contracts, and safety boundaries exist.

Commercial-pilot foundation:
- `apps/bedside-ui/` for patient request capture and approved response display.
- `apps/nurse-dashboard/` for structured task review and action.
- `device/nora-agent/`, `device/kiosk/`, and `device/watchdog/` for bedside runtime.

Final-demo scaffolding:
- `apps/demo-control/`
- `device/hardware-sim/`
- demo scripts and seeded scenario launchers.

Reversible changes:
- UI features gated by route or feature flag, not mixed into safety logic.

Verification:
- Component tests.
- Playwright flows for bedside-to-dashboard handoff.
- Device offline/degraded-mode smoke checks.

### Stage 8: Admin, Fleet, And Pilot Hardening

Objective:
Add operational controls needed for hospital pilots after the first vertical slice is stable.

Commercial-pilot foundation:
- `apps/admin-console/`
- deployment runbooks
- device and user management
- ward configuration and escalation policy management

Final-demo scaffolding:
- Demo-only dashboards remain separated from production admin functions.

Reversible changes:
- Admin actions must be auditable and role-protected.

Verification:
- Access-control tests.
- Configuration persistence smoke tests.
- Pilot environment dry run.

## Change Classification

Use this classification when adding files:

### Commercial-Pilot Foundation

Files that directly support:
- contracts
- deterministic safety policy
- service boundaries
- persistence
- auditability
- deployment readiness
- device reliability
- role and identity boundaries

### Final-Demo Scaffolding

Files that exist to support:
- seeded scenarios
- repeatable demo playback
- judge/operator control panels
- simulator-only visualization
- scripted failure injection

Demo scaffolding must depend on the same contracts and safety boundaries as production flows.

## Reversibility Rules

Every migration pull request should state:
- what bounded context changed
- what contract changed, if any
- what tests prove safety did not regress
- how to back out the change cleanly

Avoid changes that simultaneously alter contracts, storage, AI behavior, and UI without intermediate verification.

## Minimum Verification Gate Per Step

At minimum, each roadmap step should include:

1. Readme or design note updated.
2. Tests or smoke checks for the new boundary.
3. Clear distinction between commercial-pilot foundation and demo-only scaffolding.
4. Audit implications described when behavior changes.

## Exact Next Safe Build Step

The next safe build step after this roadmap is:

1. Keep `packages/contracts/` as the only approved cross-service schema source.
2. Add or refine contract validation and examples only where needed for the first vertical slice.
3. Then implement the deterministic safety policy packages and the edge AI safety service against those locked contracts.

In short: contracts and deterministic safety policy should move next, before more UI or demo implementation.
