# Commercial System Architecture

Status: Draft v0.1  
Owner: Architecture and Engineering  
Last updated: 2026-04-15

This document defines the target commercial pilot architecture for NORA v1.

## Architecture Thesis

NORA should be built as a retrofittable bedside communication and workflow augmentation system, not as a generic free-form bedside AI product and not as a nurse-call replacement.

The system should convert bedside input into structured, safety-gated nurse workflow through a small number of auditable components:

```txt
Bedside UI or Device
  -> Device Agent
  -> Edge AI Safety Service
  -> Workflow Service
  -> NORA Bridge
  -> Nurse Dashboard or Approved Hospital Workflow
  -> Audit Trail
```

## Architecture Goals

1. Preserve the product boundary documented in `docs/product/intended-use.md`.
2. Enforce the safety case documented in `docs/safety/safety-case.md`.
3. Prevent raw LLM output from reaching patients.
4. Keep emergency and red-zone paths independent of model completion.
5. Make every AI-assisted decision auditable.
6. Support a convincing global demo and a realistic hospital pilot path.
7. Avoid direct dependency on replacing certified nurse-call infrastructure.
8. Support edge-first deployment for privacy, latency, and offline resilience.

## Non-Goals

NORA v1 architecture does not attempt to:

- Replace certified nurse-call systems.
- Act as a standalone emergency response system.
- Diagnose, treat, prescribe, or provide prognosis.
- Provide autonomous clinical triage.
- Perform direct autonomous EHR writeback.
- Guarantee compatibility with every nurse-call vendor.
- Depend on a live cloud LLM for safety-critical behavior.

## Component Map

```txt
Patient
  |
  v
apps/bedside-ui or physical bedside device
  |
  v
device/nora-agent
  |
  v
services/edge-ai-safety
  |       \
  |        -> packages/safety-policy
  |        -> packages/clinical-rules
  |        -> optional NeMo Guardrails
  v
services/workflow
  |
  v
services/nora-bridge -----> services/integration-sim
  |
  v
apps/nurse-dashboard
  |
  v
services/api
  |
  v
PostgreSQL, audit log, metrics, device health
```

## Bounded Contexts

## Apps

`apps/bedside-ui`

Purpose:

- Patient-facing request capture and safe response display.

Responsibilities:

- Large-button UI.
- Text and later voice input.
- Emergency input.
- Display only approved patient responses.
- Show degraded-mode state.

Must not:

- Display raw LLM output.
- Diagnose or answer medical questions.
- Hide failure state from patient or staff.

`apps/nurse-dashboard`

Purpose:

- Nurse workflow surface for structured bedside requests.

Responsibilities:

- Show request queue by ward, room, bed, zone, and age.
- Show original wording and AI-assisted summary.
- Show safety reason and escalation state.
- Support acknowledge, assign, escalate, complete, and audit review.

Must not:

- Present AI output as clinical truth.
- Hide original patient wording.
- Encourage staff to rely on AI instead of patient assessment.

`apps/admin-console`

Purpose:

- Operational configuration.

Responsibilities:

- Hospital, ward, bed, and device setup.
- Escalation policy configuration.
- Integration adapter configuration.
- User and role management.
- Audit access controls.

Initial priority:

- Build after the vertical slice works.

`apps/demo-control`

Purpose:

- Controlled demo scenarios.

Responsibilities:

- Seed green, amber, red, blocked medical question, prompt-injection, offline, and bridge scenarios.
- Trigger simulator inputs.
- Support repeatable judging/investor demos.

Must not:

- Bypass the safety harness in production-like flows.

## Services

`services/edge-ai-safety`

Purpose:

- Safety-gated AI understanding and patient response control.

Responsibilities:

- Input normalization.
- Prompt attack detection.
- Medical safety classification.
- Structured extraction.
- Green, amber, red zone decision.
- Candidate patient response generation.
- Independent output safety scoring.
- Deterministic final broker.
- Audit event emission.

Design rule:

- The deterministic broker is the final authority. NeMo and the LLM can assist but cannot override broker policy.

`services/workflow`

Purpose:

- Convert safety decisions into nurse-visible workflow.

Responsibilities:

- Request lifecycle.
- Nurse task lifecycle.
- Escalation policy.
- Amber/red staff visibility.
- Task ownership and status transitions.
- Audit event emission.

Design rule:

- Workflow should be deterministic and explainable.

`services/nora-bridge`

Purpose:

- Retrofit integration layer.

Responsibilities:

- Convert internal nurse tasks and escalations into adapter-specific delivery commands.
- Support webhook, dashboard, mock nurse-call, future HL7/FHIR boundary, and manual export adapters.
- Track delivery status.
- Enforce idempotency.
- Retry failed deliveries.
- Emit audit events.

Design rule:

- NORA Bridge supports integration pilots. It must not claim universal nurse-call compatibility.

`services/integration-sim`

Purpose:

- Simulate hospital workflow channels before approved live integration.

Responsibilities:

- Mock nurse-call event receiver.
- Mock paging/notification endpoint.
- Mock webhook receiver.
- Demo event timeline.
- Delivery failure simulation.

`services/api`

Purpose:

- Durable backend boundary.

Responsibilities:

- Hospital, ward, room, bed, device, patient session, bedside request, zone decision, nurse task, bridge delivery, escalation policy, and audit event records.
- Authentication and role boundaries.
- Read/write APIs for apps and services.
- Health checks and status endpoints.

## Device

`device/nora-agent`

Purpose:

- Bedside device process that connects UI/hardware to the system.

Responsibilities:

- Device identity.
- Bed assignment.
- Request event submission.
- Device health events.
- Offline buffering.
- Retry.
- Emergency fallback behavior.

Design rule:

- Emergency action cannot wait for AI.

`device/kiosk`

Purpose:

- Kiosk-mode launch and lock-down behavior for bedside UI.

`device/watchdog`

Purpose:

- Recovery behavior for device process and UI failure.

`device/hardware-sim`

Purpose:

- Simulate physical inputs, network loss, service delay, and degraded behavior.

## Packages

`packages/contracts`

Purpose:

- Shared event schemas and validation helpers.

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

`packages/safety-policy`

Purpose:

- Shared safety policy definitions and approved patient response classes.

`packages/clinical-rules`

Purpose:

- Deterministic red flags and escalation-support rules.

`packages/ui`

Purpose:

- Shared non-clinical UI primitives.

## AI Safety Architecture

NORA uses layered safety:

```txt
Input
  -> normalize
  -> detect prompt attack
  -> classify medical safety risk
  -> extract structured request
  -> classify green, amber, or red
  -> select bounded response class and template only if allowed
  -> independently validate the bounded output selection
  -> deterministic broker decides final action
  -> emit audit event
```

NeMo Guardrails role:

- Input rails.
- Dialog rails.
- Output rails.
- Execution rails.
- Tool/action orchestration.

NeMo must not:

- Be the only safety authority.
- Decide final patient-facing response alone.
- Override deterministic broker policy.
- Hide safety decisions from audit.

## Data Stores

Initial production data stores:

- PostgreSQL for durable entities and audit metadata.
- Redis for queueing, retry coordination, short-lived locks, and cache.
- Local device storage for offline buffer, minimized to necessary request delivery data.
- Optional object storage only if audio retention is explicitly approved.

Default audio stance:

- Prefer discard after transcription unless a pilot policy explicitly approves storage.

## Key Data Entities

Initial entities:

- `HospitalOrganization`
- `Ward`
- `Room`
- `Bed`
- `Device`
- `PatientSession`
- `BedsideRequest`
- `PatientUtterance`
- `StructuredRequest`
- `ZoneDecision`
- `PatientResponseDecision`
- `NurseTask`
- `BridgeDelivery`
- `EscalationPolicy`
- `DeviceHealthEvent`
- `AuditEvent`

## Failure Modes

AI unavailable:

- Emergency and red-zone fallback still notify or show degraded behavior.
- Green requests can be queued or routed without AI enrichment.
- Patient sees approved degraded-mode message.

Bridge delivery failure:

- Delivery status becomes failed or retrying.
- Nurse dashboard or operator view surfaces failure.
- Audit event records failure.

Device offline:

- Device shows degraded/offline state.
- Emergency fallback instruction is shown.
- Buffered non-emergency events are replayed when safe.

Model unsafe output:

- Output safety scorer flags response.
- Broker blocks or replaces response with approved policy response.
- Audit event records block.

## Initial Build Sequence

Recommended sequence:

1. Contracts.
2. Safety policy package.
3. Edge AI safety service with stubs.
4. Workflow service.
5. API and audit model.
6. Bridge simulator.
7. Nurse dashboard.
8. Bedside UI.
9. Device simulator.
10. Safety evals.

This order keeps the product from becoming a UI-first free-form bedside AI product.

## Open Architecture Decisions

- Should `services/api`, `services/workflow`, and `services/nora-bridge` be TypeScript/Node.js, Python/FastAPI, or mixed?
- Should the web apps use Next.js or Vite/React for the first production build?
- Which model runtime is the first target for local edge inference?
- Which hospital workflow channel should NORA Bridge simulate first?
- Which authentication provider should be used for the pilot stack?
- Should audio ever be stored, or always discarded after transcription?
