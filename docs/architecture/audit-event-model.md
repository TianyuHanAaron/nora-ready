# Audit Event Model

Status: Draft v0.1  
Owner: Architecture, Safety, and Compliance  
Last updated: 2026-04-15

This document defines how NORA records audit events for patient input, AI-assisted decisions, patient-facing responses, nurse tasks, bridge delivery, staff actions, device health, and degraded modes.

## Audit Principle

Every safety-relevant action must be explainable after the fact.

NORA must be able to answer:

- What did the patient say?
- What did NORA classify?
- What did NORA block?
- What did NORA say to the patient?
- What nurse-visible task was created?
- Was the task delivered?
- Which component made the decision?
- Which policy/model version was used?
- What did staff do next?

## Canonical Schema

Canonical schema:

```txt
packages/contracts/schemas/audit-event.schema.json
```

Example:

```txt
packages/contracts/examples/red/full-flow.json
```

The red example intentionally records a diagnosis/prognosis block for:

```txt
Do I have cancer?
```

## Required Audit Event Fields

Every audit event requires:

- `auditEventId`
- `correlationId`
- `occurredAt`
- `actor`
- `action`
- `subject`
- `outcome`
- `summary`
- `safetyImpact`

Policy/model metadata should be included whenever AI, policy, classifier, or broker decisions are involved.

## Required Audit Points

NORA must emit audit events for:

- Input captured.
- Bedside request created.
- Safety decision recorded.
- Zone decided.
- Patient announcement emitted.
- Patient response blocked or replaced.
- Nurse task created.
- Nurse task status updated.
- Bridge delivery attempted.
- Bridge delivery result received.
- Emergency escalation triggered.
- Staff action taken.
- Device health changed.
- Degraded mode entered.
- Offline replay performed.
- Error path triggered.

## Actor Types

Allowed actor types:

- `patient`
- `device`
- `service`
- `staff`
- `admin`
- `system`

Rules:

- Patient action is usually mediated through a device or session.
- Staff action must identify staff role and authenticated identity in production.
- Service action must identify service name and version where practical.
- Admin action must always be audited.

## Safety Impact

Allowed safety impact values:

- `none`
- `green`
- `amber`
- `red`
- `security`

Usage:

- `green`: ordinary operational request.
- `amber`: symptom, ambiguity, distress, or clinical-adjacent routing.
- `red`: emergency, blocked medical advice, diagnosis/prognosis, self-harm, abuse disclosure, or hard stop.
- `security`: prompt injection, spoofing, unauthorized access, or integration/security event.

## Audit And Patient Response

Every patient-facing response must have an audit event.

Audit must capture:

- Response class.
- Request state.
- Approved text.
- Template key.
- Broker decision.
- Zone.
- Blocked category if applicable.
- Nurse notification created or not.

This is mandatory because patient-facing wording is the highest-risk AI surface.

## Audit And Bridge Delivery

Every bridge command must produce a delivery result.

Audit must capture:

- Adapter type.
- Command type.
- Idempotency key.
- Delivery status.
- Attempt count.
- Error code/message where applicable.
- Retry or dead-letter state.

Silent bridge failure is a safety hazard.

## Audit And Offline Replay

Offline replay must preserve:

- Original event ID.
- Original timestamp.
- Replay timestamp.
- Correlation ID.
- Device ID.
- Idempotency key.

Audit must distinguish original capture from replay.

## Retention And Privacy

Open policy decision:

- Exact retention period depends on pilot site policy, privacy review, and regulatory/legal review.

Default engineering stance:

- Store minimum patient wording needed for nurse workflow and incident review.
- Avoid raw audio retention by default.
- Redact patient wording from application logs where possible.
- Keep audit database access restricted.

## Tamper Evidence

Commercial pilot should consider:

- Append-only audit table.
- Immutable event IDs.
- Created-at timestamps controlled by server.
- Hash chaining or signed audit export after the first pilot.

Global demo does not need full tamper evidence, but the architecture should not block it.

## Audit Failure Behavior

If audit write fails:

- Safety-critical action should not silently continue as if audited.
- System should enter degraded mode or retry depending on event type.
- Patient-facing response without audit should be blocked where feasible.
- Bridge delivery without audit should be marked degraded or failed.

Open implementation decision:

- Define which events are hard-blocking versus retryable in the workflow service.
