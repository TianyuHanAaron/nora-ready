# NORA Nurse Workflow

## Purpose

The nurse dashboard is an operator workflow surface, not a message-thread inbox. Its job is to help ward staff understand what happened at bedside before they walk into the room.

## Workflow Boundary

- NORA preserves the patient's original wording.
- NORA adds an AI-assisted operational summary.
- NORA shows the safety reason that caused the request to become green, amber, or red.
- NORA recommends an operational next step.
- NORA does not replace clinician judgment, provide diagnosis, or make treatment decisions.

## Queue Model

- `green`: non-clinical or low-risk operational work that still benefits from structured context.
- `amber`: ambiguous, symptom-bearing, or safety-sensitive work that must remain nurse-visible.
- `red`: emergency or blocked high-risk content that requires immediate escalation or explicit human handling.

## Request Lifecycle Ownership

Workflow state, not UI heuristics, is the source of truth for what NORA may announce back to the patient. The current deterministic lifecycle states are:

- `received`
- `nurse_notified`
- `confirmed`
- `in_progress`
- `staff_on_the_way`
- `completed`
- `escalated`
- `degraded`

Those states are triggered by:

- bedside input
- safety-harness decisions
- nurse or operator actions
- bridge or integration events
- degraded fallback behavior

Patient-facing output is derived from that lifecycle state. NORA does not let bedside copy drift independently from the workflow state machine.

## Task Detail

Each task should show:

- ward, room, and bed location
- original patient wording
- AI-assisted summary
- safety reason
- recommended nurse action
- workflow status and priority
- audit timeline
- bridge delivery status or missing-data state

## Live And Fallback Behavior

- Live mode reads `viewerAccess`, `platformStatus`, and `dashboardTasks` from `services/api`.
- Demo fallback remains explicit and visible when the live backend is unavailable, unhealthy, or unauthenticated.
- Live and demo data must not be mixed in one queue because that weakens trust and auditability.

## Operator Trust Rules

- Label summaries as `AI-assisted`.
- Keep red-path work visually obvious.
- Preserve empty queue states instead of backfilling fake alerts.
- Show missing bridge or audit telemetry as missing data, not as a hidden success.
- Reflect true request state transitions such as `confirmed`, `in_progress`, and `staff_on_the_way`, rather than inferring them from UI timing alone.
