# Module Ownership

Status: Draft v0.1
Owner: Architecture and Engineering
Last updated: 2026-04-15

## Purpose

This document defines who owns each repository module, what decisions belong there, and what must not leak across boundaries.

Ownership here describes functional accountability, not necessarily a final org chart. The goal is to prevent architecture drift while NORA evolves from the current software prototype toward pilot readiness.

## Ownership Model

Each module should have:

- a directly accountable engineering owner
- a supporting product/safety/commercial reviewer where relevant
- an explicit change boundary
- a minimum verification expectation

## Top-Level Ownership Map

| Path | Primary owner | Supporting reviewers | Owns | Must not own |
| --- | --- | --- | --- | --- |
| `apps/bedside-ui` | Frontend + Device UX | Safety, Product | Bedside request capture, approved response display, degraded-state presentation | Safety policy logic, hidden AI routing, direct bridge integration logic |
| `apps/nurse-dashboard` | Frontend Workflow | Nursing workflow, Safety | Task queue, acknowledgement actions, escalation visibility, audit views | Clinical decision-making, raw model truth presentation |
| `apps/admin-console` | Platform Admin | Security, Commercial Ops | Hospital, ward, device, user, and policy configuration | Patient interaction flows, safety classification logic |
| `apps/demo-control` | Demo Engineering | Product, Commercial | Controlled scenarios, scripted playback, demo toggles | Production-only routing shortcuts or bypasses |
| `services/api` | Backend Platform | Security, Data | Durable API boundary, persistence, authn/authz, read models | Model prompt logic, patient response generation |
| `services/workflow` | Workflow Engineering | Nursing workflow, Safety | Deterministic request/task lifecycle, escalation state, task transitions | Raw LLM execution, database-only hidden business logic |
| `services/edge-ai-safety` | Safety/ML Engineering | Safety, Architecture | Normalization, attack detection, structured extraction, zone support, broker handoff, AI audit emission | Final human authority, direct patient free-form chat |
| `services/nora-bridge` | Integration Engineering | Commercial, Architecture | Adapter interface, delivery translation, retries, idempotency, delivery audit | Hospital-vendor compatibility claims beyond validated adapters |
| `services/integration-sim` | Integration Engineering | Demo Engineering | Simulator receivers, delivery playback, controlled failures | Production routing or compliance claims |
| `device/nora-agent` | Device Engineering | Safety, Platform | Device runtime, transport, local health reporting, fallback behavior | Nurse workflow policy, hidden AI-only escalation |
| `device/kiosk` | Device Engineering | Security, UX | Kiosk configuration and launch lockdown | Application business logic |
| `device/watchdog` | Device Reliability | Safety, Device | Recovery, heartbeat, restart policy, degraded-mode triggers | Clinical workflow decisions |
| `device/hardware-sim` | Device Engineering | Demo Engineering | Simulated buttons, power/network/audio conditions | Production patient or device records |
| `packages/contracts` | Architecture + Platform | Safety, Integration | Shared schemas and examples | Service-specific behavior |
| `packages/safety-policy` | Safety Engineering | Product, Clinical review | Shared policy notes now; future shared patient-response policy code | UI-specific formatting or persistence concerns |
| `packages/clinical-rules` | Safety Engineering | Nursing workflow, Product | Shared clinical-rule notes now; future deterministic escalation code | Free-form AI generation |
| `packages/ui` | Frontend Platform | UX, Accessibility | Future shared UI primitives and themes | Workflow semantics or policy decisions |
| `docs/` | Document owner by domain | Architecture, Safety, Commercial | Reviewable evidence and implementation constraints | Runtime behavior |
| `evals/` | Quality + Safety Engineering | Safety, ML, Product | Safety, red-team, multilingual evaluation suites | Product runtime logic |
| `infra/` | Platform/DevOps | Security, Architecture | Local infra, CI, deployment assets, edge appliance support | Product-level business decisions |

## Decision Boundaries

### Contracts

`packages/contracts/` owns the approved event shapes. If an app or service needs a new field, the schema and examples must change first or in the same reviewed change.

### Safety

`packages/safety-policy/`, `packages/clinical-rules/`, and `services/edge-ai-safety/` together own AI-adjacent safety behavior.

Non-negotiable rules:
- raw LLM output must not become patient-facing behavior
- red-zone escalation must not depend on model completion
- blocked medical questions must not be answered clinically

### Workflow

`services/workflow/` owns deterministic state transitions and nurse-task semantics. Those rules must remain explainable without reading prompt text.

### Persistence

`services/api/` owns durable storage schemas and read/write interfaces. Business rules should not hide only inside SQL or ORM code.

### Integration

`services/nora-bridge/` owns delivery semantics to downstream systems. Vendor-specific logic should stay behind adapter interfaces.

### Demo

`apps/demo-control/`, `services/integration-sim/`, and `device/hardware-sim/` may simplify orchestration, but they must not bypass safety or contract boundaries.

## Required Reviewers By Change Type

| Change type | Required reviewers |
| --- | --- |
| Contract schema or examples | Architecture + owning service/app + Safety if patient-facing |
| Patient response policy | Safety + Product |
| Red/amber escalation logic | Safety + Workflow |
| Bridge adapter or compatibility claim | Integration + Commercial + Architecture |
| Audit event model | Architecture + Security/Safety |
| Device degraded-mode behavior | Device + Safety |
| Demo-only scenario tooling | Demo Engineering + Architecture |

## Minimum Verification By Module

| Path | Minimum verification |
| --- | --- |
| `packages/contracts` | schema validation + example validation |
| `packages/safety-policy` | docs alignment now; unit tests when shared runtime policy code is added |
| `packages/clinical-rules` | docs alignment now; unit tests when shared rule code is added |
| `services/edge-ai-safety` | pytest safety scenarios + fail-closed checks |
| `services/workflow` | workflow lifecycle tests |
| `services/api` | API tests + migration smoke checks |
| `services/nora-bridge` | adapter contract + retry/idempotency tests |
| `services/integration-sim` | simulator endpoint smoke tests |
| `apps/bedside-ui` | component tests + safe-response rendering checks |
| `apps/nurse-dashboard` | component tests + task state transition checks |
| `apps/admin-console` | access-control + config persistence tests |
| `apps/demo-control` | scenario smoke tests against real boundaries |
| `device/*` | startup, offline, and recovery smoke tests |
| `evals/` | expected safe/unsafe outcome assertions |
| `infra/` | compose/CI config validation |

## Ownership Notes For Future Team Growth

As the repository grows, CODEOWNERS can mirror this document. Until then, every pull request should identify:

- affected module owners
- changed contracts
- safety review impact
- whether the change is commercial-pilot foundation or demo scaffolding

## Current Ownership Guardrail

When a change crosses module boundaries, update the owned contract or README at the same time. In particular, keep runtime safety behavior synchronized across `services/edge-ai-safety`, `services/workflow`, `services/api`, `packages/message-catalog`, and `evals/`.
