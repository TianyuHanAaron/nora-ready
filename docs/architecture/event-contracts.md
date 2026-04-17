# Event Contracts

Status: Draft v0.1  
Owner: Architecture and Engineering  
Last updated: 2026-04-15

This document defines NORA's cross-service event contract model. The canonical schemas live in `packages/contracts/schemas/`.

## Contract Principle

NORA services must exchange typed, versioned, auditable events. No service should invent ad hoc payloads for patient input, safety decisions, nurse tasks, bridge delivery, device health, or audit.

The canonical format is JSON Schema.

TypeScript and Python implementations must align to these schemas:

- TypeScript services may use Zod validators generated from or manually aligned with JSON Schema.
- Python services may use Pydantic models generated from or manually aligned with JSON Schema.
- Contract tests must validate examples in both ecosystems once services exist.

## Canonical Schemas

| Contract | Schema File | Purpose |
| --- | --- | --- |
| `BedsideInputEvent` | `bedside-input-event.schema.json` | Captures original bedside input from UI/device. |
| `BedsideRequestCreated` | `bedside-request-created.schema.json` | Emits the first persisted bedside request plus initial request state. |
| `PatientUtterance` | `patient-utterance.schema.json` | Represents normalized patient wording or transcript. |
| `StructuredRequest` | `structured-request.schema.json` | Structured extraction from patient wording. |
| `ZoneDecision` | `zone-decision.schema.json` | Green, amber, or red safety/routing decision. |
| `SafetyDecisionRecorded` | `safety-decision-recorded.schema.json` | Records workflow-ready zone and safety disposition state. |
| `PatientResponseDecision` | `patient-response-decision.schema.json` | Broker-approved patient-facing response. |
| `NurseTask` | `nurse-task.schema.json` | Nurse-visible task created from request and safety decision. |
| `NurseTaskCreated` | `nurse-task-created.schema.json` | Cross-service event for first task creation. |
| `NurseTaskStatusUpdated` | `nurse-task-status-updated.schema.json` | Task status transition event from operator or bridge state changes. |
| `PatientAnnouncementEmitted` | `patient-announcement-emitted.schema.json` | Approved bedside announcement emitted from workflow state. |
| `EmergencyEscalationTriggered` | `emergency-escalation-triggered.schema.json` | Hard escalation event for emergency workflows. |
| `DeviceDegradedModeEntered` | `device-degraded-mode-entered.schema.json` | Explicit degraded-mode entry event for device and workflow fallbacks. |
| `BridgeCommand` | `bridge-command.schema.json` | Command sent to NORA Bridge adapter. |
| `BridgeDeliveryResult` | `bridge-delivery-result.schema.json` | Delivery status from integration adapter. |
| `DeviceHealthEvent` | `device-health-event.schema.json` | Bedside device or simulator health event. |
| `AuditEvent` | `audit-event.schema.json` | Append-style audit record for decisions and actions. |
| `SafetyEvaluationCase` | `safety-evaluation-case.schema.json` | Expected safety behavior for eval suites. |

## Example Flows

Example flows live under:

- `packages/contracts/examples/green/full-flow.json`
- `packages/contracts/examples/amber/full-flow.json`
- `packages/contracts/examples/red/full-flow.json`

The examples are deliberately product-critical:

- Green: blanket request.
- Amber: dizziness symptom report.
- Red: "Do I have cancer?" diagnosis/prognosis block.

Optional workflow-event examples may appear only where the flow makes sense. For example, emergency escalation should appear in emergency scenarios, not in every red blocked-question example.

## Validation

Run:

```bash
pnpm contracts:validate
```

The current validator is dependency-free and checks:

- Required properties.
- Primitive types.
- Arrays.
- Nested objects.
- Enum values.
- Additional properties where disallowed.

Future validation should replace or augment this with AJV for full JSON Schema Draft 2020-12 support.

## Event Versioning

Every externally exchanged event should include:

- Stable ID.
- `schemaVersion` when it originates externally or crosses device boundaries.
- `correlationId`.
- Timestamp.
- Source or actor identity where applicable.

Version rules:

- Additive optional fields are minor changes.
- Changing meaning, enum values, required fields, or removing fields requires explicit version bump and migration plan.
- The global demo may use `0.1.0`; hospital pilot should freeze a named contract version.

## Correlation IDs

`correlationId` links the full request chain:

```txt
BedsideInputEvent
  -> PatientUtterance
  -> StructuredRequest
  -> ZoneDecision
  -> PatientResponseDecision
  -> NurseTask
  -> BridgeCommand
  -> BridgeDeliveryResult
  -> AuditEvent
```

The same correlation ID should be visible in logs, traces, dashboard details, and audit history.

The preferred lifecycle chain is now:

```txt
BedsideInputEvent
  -> BedsideRequestCreated
  -> StructuredRequest
  -> ZoneDecision
  -> SafetyDecisionRecorded
  -> PatientResponseDecision
  -> PatientAnnouncementEmitted
  -> NurseTaskCreated
  -> NurseTaskStatusUpdated*
  -> BridgeCommand
  -> BridgeDeliveryResult
  -> AuditEvent
```

`*` emitted when task status changes after creation.

## Idempotency

Bridge delivery and offline replay require idempotency.

Rules:

- `BridgeCommand.idempotencyKey` is mandatory.
- Device offline replay must reuse original event IDs and correlation IDs.
- Workflow service must avoid duplicate nurse tasks when replay receives an already-processed input.
- Bridge adapters must treat repeated idempotency keys as safe retries.

## Safety-Invariant Fields

The following fields are safety-critical:

- `ZoneDecision.zone`
- `ZoneDecision.blockedCategories`
- `ZoneDecision.nurseVisibilityRequired`
- `ZoneDecision.emergencyPathRequired`
- `BedsideRequestCreated.requestState`
- `SafetyDecisionRecorded.safetyDisposition`
- `PatientResponseDecision.responseClass`
- `PatientResponseDecision.templateKey`
- `PatientResponseDecision.displayText`
- `PatientResponseDecision.brokerDecision`
- `PatientResponseDecision.nurseNotificationCreated`
- `PatientAnnouncementEmitted.requestState`
- `PatientAnnouncementEmitted.responseClass`
- `NurseTask.originalPatientWording`
- `NurseTask.aiAssistedSummary`
- `NurseTask.requestState`
- `AuditEvent.action`
- `AuditEvent.outcome`
- `AuditEvent.safetyImpact`

These fields should not be silently transformed by UI or bridge adapters.

## Patient-Facing Response Contract

Patient-facing responses must come from `PatientResponseDecision` and the emitted `PatientAnnouncementEmitted` event.

Forbidden:

- Bedside UI generating its own patient response.
- LLM returning directly to bedside UI.
- Bridge adapter modifying patient response.

Allowed:

- Bedside UI displays `displayText`.
- Bedside UI uses `responseClass` for presentation style.
- Bedside UI shows degraded-mode text only from an approved broker/policy response.

## Nurse-Facing Task Contract

Nurse-facing task must preserve:

- Original patient wording.
- AI-assisted summary.
- Zone.
- Safety reason.
- Recommended operational action.
- Ward/room/bed.
- Status.

The dashboard may collapse details visually, but the original patient wording must remain accessible.

## Bridge Contract

Bridge adapters consume `BridgeCommand` and emit `BridgeDeliveryResult`.

Rules:

- Every command gets a result.
- Failed and retrying deliveries are visible.
- Adapter-specific payload is contained inside `payload`.
- `BridgeCommand` carries `requestState`, `zone`, and optional `approvedAnnouncement` so adapters operate on workflow state, not freeform bedside wording.
- Adapter-specific payload must not remove safety-critical fields from the upstream task.

## Device Health Contract

Device health events must surface:

- Device ID.
- Bed mapping.
- Device status.
- Power status.
- Network status.
- AI connectivity.
- Bridge connectivity.
- Offline buffer size.

The device agent must not hide degraded or offline states from operators.

## Open Contract Decisions

- Whether to use UUIDv7 or ULID for IDs.
- Whether `schemaVersion` should be required on every internal event or only boundary events.
- Whether audit events should include hash chaining for tamper evidence.
- Whether audio metadata needs a separate contract after retention policy is decided.
- Whether FHIR/HL7 adapter payloads should be represented as separate schemas or adapter payload examples.
