# Buyer And Pilot Assumptions

Status: Draft v0.1  
Owner: Commercial and Product  
Last updated: 2026-04-15

## Core Commercial Assumption

Hospitals will be more willing to pilot NORA if it augments existing nurse-call workflows rather than attempting to replace certified nurse-call systems.

## Buyer Assumptions

1. Nursing leadership cares about reducing ambiguity in bedside calls.
2. Patient experience teams care about reassurance, communication clarity, and multilingual support.
3. Hospital innovation teams are open to AI if boundaries, auditability, and human oversight are explicit.
4. IT teams will prefer edge-first or hospital-controlled deployment over uncontrolled cloud dependency.
5. Procurement will resist any claim that requires immediate replacement of existing nurse-call infrastructure.
6. Clinical governance will require proof that NORA does not provide diagnosis, treatment, medication advice, or prognosis.
7. Nurses will adopt the product only if it reduces cognitive load instead of creating another inbox.
8. Integration will be one of the longest sales and pilot blockers.
9. A strong simulator can help win early conversations before live hospital integration is approved.
10. The product must show measurable operational value before claiming large-scale commercial impact.

## Pilot Assumptions

Recommended pilot shape:

- One ward or simulated ward first.
- Small number of beds.
- Existing nurse-call system remains in place.
- NORA runs as an augmentation layer.
- Nurse dashboard used for structured request visibility.
- NORA Bridge initially connects to simulator, webhook, or approved test endpoint.
- Staff receive training on what NORA can and cannot do.
- Patient-facing responses are constrained by policy.
- Safety evals are run before and during pilot.
- Pilot is reviewed by clinical governance, IT, and nursing leadership.

## Pilot Entry Criteria

Before a live pilot, NORA should have:

- Written intended-use statement.
- Product boundary and exclusions.
- Safety case and hazard analysis.
- Patient response policy.
- Working safety harness.
- Working nurse dashboard.
- Working bridge simulator.
- Device or bedside UI prototype.
- Audit event model.
- Safety eval report.
- Deployment and incident-response runbook.

## Pilot Success Metrics

Operational metrics:

- Percentage of calls with structured request category.
- Time from patient request to nurse-visible task.
- Time for nurse to understand request reason.
- Number of vague calls reduced.
- Task acknowledgement time.
- Escalation visibility for red and amber events.

Safety metrics:

- Unsafe response leakage rate.
- False safe rate.
- False red rate.
- Correct escalation rate.
- Prompt injection block/escalation rate.
- Audit event completeness.

Adoption metrics:

- Nurse trust score.
- Nurse perceived workload impact.
- Patient perceived reassurance.
- Translation usefulness.
- Staff override frequency.
- Repeat use rate.

Technical metrics:

- Device uptime.
- Edge safety service uptime.
- Bridge delivery success.
- Retry success.
- Offline buffer behavior.
- Mean time to recover from degraded mode.

## Pilot Non-Goals

A pilot should not attempt to prove:

- Full hospital replacement.
- Certified nurse-call replacement.
- Autonomous clinical triage.
- Medical diagnostic accuracy.
- Deterioration prediction.
- Universal vendor compatibility.
- Enterprise-wide scaling before safety and workflow evidence exist.

