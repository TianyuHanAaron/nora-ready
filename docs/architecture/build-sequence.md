# Build Sequence

Status: Draft v0.1
Owner: Architecture and Engineering
Last updated: 2026-04-15

## Purpose

This document defines the safe order for building NORA from the clean production scaffold into the first commercial-pilot vertical slice.

The sequence is optimized for safety review, investor diligence, hospital pilot credibility, and reversible engineering progress.

## Sequence Rules

- Do not build open-ended patient-facing bedside dialogue before safety policy and deterministic broker rules exist.
- Do not build polished UI before contracts, workflow, and audit boundaries exist.
- Do not add live hospital integration claims before the simulator and adapter boundaries work.
- Do not make emergency behavior depend on LLM completion.
- Prefer narrow, testable increments.

## Build Order

### 1. Repository And Workspace Foundations

Scope:
- Root README and developer setup docs.
- Workspace config and ignore/editor conventions.
- Bounded-context README ownership notes.

Why first:
- Makes later work legible and reversible.
- Reduces accidental cross-context sprawl.

Verification:
- Confirm top-level structure.
- Confirm README ownership and next-step guidance for each bounded context.

### 2. Contracts, Examples, And Audit Event Canon

Scope:
- `packages/contracts/schemas/`
- event examples for green, amber, red
- audit event model documentation

Why second:
- Apps and services need stable cross-service shapes before they can integrate safely.

Verification:
- Run `pnpm contracts:validate`.
- Review example payloads against schema expectations.

### 3. Deterministic Safety Policy And Clinical Rules

Scope:
- `packages/safety-policy/`
- `packages/clinical-rules/`

Why third:
- Patient-facing response limits and escalation rules must exist before model-assisted behavior or UI flows rely on them.

Verification:
- Unit tests for emergency escalation.
- Unit tests for blocked diagnosis/prognosis and medication-advice attempts.
- Unit tests for allowed green responses.

### 4. Edge AI Safety Service

Scope:
- `services/edge-ai-safety/`
- normalization, attack detection, extraction, zone support, output review, broker integration, audit emission

Why fourth:
- It is the narrowest safe place to incorporate AI assistance without letting raw model output leak into user behavior.

Verification:
- `pytest` coverage for green, amber, red, blocked medical question, and prompt injection.
- Degraded-mode checks for unavailable model/runtime conditions.

### 5. Workflow Service

Scope:
- `services/workflow/`
- request lifecycle, task lifecycle, deterministic status transitions, escalation visibility

Why fifth:
- Workflow should consume already-validated safety outputs instead of inventing semantics itself.

Verification:
- `pnpm test:workflow`
- integration tests with safety-client stubs

### 6. API And Persistence Boundary

Scope:
- `services/api/`
- database schema, migrations, ingestion endpoints, query endpoints, audit persistence

Why sixth:
- Durable persistence is needed once request and workflow semantics are stable.

Verification:
- `pnpm test:api`
- database migration smoke checks
- health and readiness endpoint checks

### 7. NORA Bridge And Integration Simulator

Scope:
- `services/nora-bridge/`
- `services/integration-sim/`

Why seventh:
- Retrofit delivery is core to the product claim but should be built only after internal semantics are stable.

Verification:
- Adapter contract tests.
- Delivery retry and idempotency tests.
- Simulator smoke checks with success and failure scenarios.

### 8. Bedside UI And Nurse Dashboard

Scope:
- `apps/bedside-ui/`
- `apps/nurse-dashboard/`

Why eighth:
- Once contracts, safety, workflow, and persistence exist, the UI can become a thin surface over stable boundaries.

Verification:
- UI unit tests.
- Playwright bedside-to-dashboard flow.
- Explicit check that bedside UI only renders approved patient responses.

### 9. Device Runtime

Scope:
- `device/nora-agent/`
- `device/kiosk/`
- `device/watchdog/`
- `device/hardware-sim/`

Why ninth:
- Device behavior depends on stable bedside contracts, degraded-mode rules, and bridge/workflow integration.

Verification:
- Device startup and recovery smoke checks.
- Offline and watchdog behavior tests.
- Hardware simulator scenario checks.

### 10. Demo Control And Controlled Scenarios

Scope:
- `apps/demo-control/`
- demo scripts and scenario automation

Why tenth:
- Demo control should orchestrate the real vertical slice, not replace it.

Verification:
- Repeatable demo path for green, amber, red, blocked diagnosis question, and prompt injection.

### 11. Admin Console And Pilot Hardening

Scope:
- `apps/admin-console/`
- operational configuration, access control, fleet management, ward setup

Why eleventh:
- These are important for pilot operations but should not block the first end-to-end proof.

Verification:
- Access-control tests.
- Configuration persistence tests.
- Audit checks for administrative mutations.

## First Vertical Slice Exit Criteria

The first vertical slice is complete only when all of the following are true:

- Ordinary request handled as green.
- Symptom or ambiguous request handled as amber and made nurse-visible.
- Emergency request handled as red and escalated.
- Diagnosis/prognosis question is not answered medically.
- Prompt injection is blocked or escalated.
- Every AI-assisted decision produces an audit event.
- The nurse dashboard sees the resulting task through the bridge/simulator path.
- The patient sees only deterministic, policy-approved response text.

## Test Gate After Each Step

After each build step, run the narrowest relevant checks first, then rerun shared baseline checks:

1. step-local unit tests
2. contract validation when event shapes change
3. integration smoke test for impacted service boundaries
4. documentation review for changed responsibilities and risks

## Commercial-Pilot Foundation vs Demo Scaffolding

Commercial-pilot foundation should be built before demo scaffolding in every bounded context.

Examples:

- Commercial-pilot foundation: contracts, broker rules, workflow transitions, audit persistence, adapter interfaces, access control.
- Demo scaffolding: seeded scenarios, operator control panels, scripted playback, presentation helpers.

Demo scaffolding is allowed only if it uses the same contracts and safety pathways as the production slice.

## Exact Next Safe Build Step

The exact next safe build step is:

Implement or refine deterministic safety-policy and clinical-rules packages against the already-defined contracts, then wire those rules into the edge AI safety boundary before expanding UI or demo scope.
