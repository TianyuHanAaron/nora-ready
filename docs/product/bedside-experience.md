# NORA Bedside Experience

## Purpose

The bedside UI is the patient-facing capture surface for NORA. Its job is to let a patient request help quickly, preserve the original wording, and show only approved, safety-gated responses.

## Product Boundary

- NORA is not a medical chatbot.
- NORA may acknowledge, route, escalate, or degrade visibly.
- NORA may not diagnose, provide prognosis, recommend treatment, recommend medication changes, or impersonate a clinician.
- Emergency interaction must remain one action away and must not wait for model completion.

## Patient State Machine

- `idle`: no active request in progress.
- `capture_pending`: the patient has started entering a request or selected a quick action.
- `submitting`: the bedside runtime is submitting the request.
- `acknowledged`: NORA has returned an approved low-risk acknowledgement.
- `nurse_notified`: NORA has created or updated a nurse-visible task and returned an approved notification-style response.
- `emergency_escalated`: emergency fallback is latched locally and a parallel event is submitted when possible.
- `offline_buffered`: non-emergency request is being preserved for replay because transport is unavailable.
- `degraded_mode`: upstream AI or bridge availability is impaired, so the bedside UI is showing an approved degraded response instead of pretending the path is healthy.

## Live Path

The current production-shaped path is:

`bedside-ui -> bedside-ui /api/requests -> services/api /device/events -> workflow -> approved patient response`

The bedside UI never renders raw model output. It renders only the approved patient message and approved response class returned by the current NORA pipeline.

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
