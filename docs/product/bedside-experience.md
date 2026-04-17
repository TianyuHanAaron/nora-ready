# NORA Bedside Experience

## Purpose

The bedside UI is the patient-facing capture surface for NORA. Its job is to let a patient request help quickly, preserve the original wording, and show only approved, safety-gated request and status messages.

## Product Boundary

- NORA is not a medical-answering bedside surface.
- NORA is a bounded bedside request-and-status terminal, not an AI companion persona.
- NORA may acknowledge, route, escalate, or degrade visibly.
- NORA may not diagnose, provide prognosis, recommend treatment, recommend medication changes, or impersonate a clinician.
- Emergency interaction must remain one action away and must not wait for model completion.
- Bedside messaging must stay short, operational, and workflow-linked.

## Patient State Machine

- `idle`: no active request in progress.
- `listening`: the patient has started entering a request or the bedside device has armed a capture path after a short press.
- `submitting`: the bedside runtime is submitting the request.
- `request_received`: NORA has returned an approved low-risk acknowledgement.
- `nurse_notified`: NORA has created or updated a nurse-visible task and returned an approved notification-style response.
- `confirmed`: staff or workflow has explicitly confirmed the request.
- `staff_on_the_way`: the workflow has updated the request to an en-route status.
- `in_progress`: the request remains active and visible.
- `request_completed`: the workflow has marked the request complete.
- `emergency_escalated`: emergency fallback is latched locally and a parallel event is submitted when possible.
- `offline_buffered`: non-emergency request is being preserved for replay because transport is unavailable.
- `degraded_mode`: upstream AI or bridge availability is impaired, so the bedside UI is showing an approved degraded response instead of pretending the path is healthy.

## Button-First Device Model

- Short press: begin capture or arm the local microphone path.
- Second short press: end capture and submit the request.
- Long press emergency: trigger local emergency fallback immediately.

Recommended visible feedback:

- short press ready state: soft white or blue LED plus a ready chime
- request received: green acknowledgement cue
- degraded or offline buffering: amber degraded cue
- emergency fallback: red flash and local alarm path

## Live Path

The current production-shaped path is:

`bedside-ui -> bedside-ui /api/requests -> services/api /device/events -> workflow -> approved bedside status message`

The bedside UI never renders raw model output. It renders only the approved bedside message and approved response class returned by the current NORA pipeline.

## Demo Fallback

The scenario pack remains available, but only as an explicit simulation fallback. It should be used when:

- live config is missing
- the team wants a deterministic stage demo
- backend services are intentionally not running

The UI must label this clearly as simulation and must not mix live and simulated behavior.

## Bedside Trust Rules

- Preserve original patient wording in the interaction view.
- Show degraded or offline behavior explicitly.
- Keep emergency escalation visually obvious.
- Use short, calm, plain-language responses.
- Keep touch targets large enough for stressed or frail patients.
- Avoid chat-style message history, device-persona language, or open-ended back-and-forth.
