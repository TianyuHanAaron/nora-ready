# Top Risks And Assumptions

Status: Draft v0.1  
Owner: Product, Safety, Engineering, and Commercial  
Last updated: 2026-04-15

## Risk Summary

NORA's biggest risk is not whether the idea is valuable. The idea addresses a common communication gap. The biggest risk is whether the product can be deployed safely, integrated realistically, and trusted by nurses without drifting into medical advice or infrastructure replacement.

## Top Risks

1. Unsafe patient-facing AI response. Mitigation: no raw LLM output, deterministic broker, safety evals, red-zone escalation.
2. Product perceived as diagnosis or triage. Mitigation: strict intended use, patient response policy, staff-visible routing, no clinical claims.
3. Hospital integration complexity. Mitigation: NORA Bridge, adapter architecture, simulator-first pilots, no universal compatibility claim.
4. Nurse workflow rejection. Mitigation: design around structured tasks, not chat; measure cognitive load; include nurse feedback loops.
5. Emergency pathway liability. Mitigation: preserve existing nurse-call path; emergency behavior independent of AI completion.
6. Privacy and PHI exposure. Mitigation: data minimization, edge-first processing, audit controls, retention policy.
7. AI hallucination or overconfident response. Mitigation: constrained response classes, output safety scoring, deterministic final broker.
8. Poor multilingual safety. Mitigation: multilingual evals, translation confidence handling, nurse-visible original wording.
9. Device reliability failure. Mitigation: watchdog, offline buffering, health events, degraded-mode design.
10. Commercial overclaiming. Mitigation: investor materials tied to product boundary, pilot evidence, and measured workflow outcomes.

## Technical Assumptions To Validate

- Edge AI can run with acceptable latency for request understanding and safe acknowledgement.
- Safety classifier adapters can be swapped without changing product workflow.
- Structured contracts can support all services without ad hoc payload drift.
- The bridge simulator can convincingly demonstrate retrofit value.
- Offline buffering can preserve auditability without storing excessive patient data.
- Nurse dashboard can show enough context without causing alert fatigue.

## Clinical Workflow Assumptions To Validate

- Nurses value pre-room context enough to change workflow.
- Amber events can be surfaced without overwhelming staff.
- Patients understand that NORA is not a clinician.
- Short safe acknowledgements reduce anxiety without creating false reassurance.
- Charge nurses can use queue visibility without feeling it is surveillance.

## Commercial Assumptions To Validate

- Hospitals will buy communication intelligence as an augmentation layer.
- A pilot can be approved without full nurse-call replacement certification.
- Procurement sees value in retrofit-first deployment.
- Nursing leadership views NORA as workflow support, not staff replacement.
- Investors understand the wedge is integration plus safety, not chatbot novelty.

## Evidence Needed Before Stronger Claims

Before claiming pilot readiness:

- Product boundary approved internally.
- Safety case drafted.
- Hazard analysis drafted.
- Patient response policy implemented.
- Safety harness tests passing.
- Nurse dashboard working.
- Bridge simulator working.
- Audit trail complete.
- Demo can run without live cloud LLM dependency.

Before claiming commercial readiness:

- Live or realistic ward simulation feedback.
- Security review.
- Privacy review.
- Deployment runbook.
- Device reliability evidence.
- Integration evidence.
- Incident response process.
- Clinical governance review.

