# Pilot Plan

Status: Draft v0.1
Owner: Commercial + Product + Engineering
Last updated: 2026-04-16

Pilot thesis
The first NORA pilot should prove that bedside communication can become clearer, safer, and more actionable without replacing certified nurse-call infrastructure.

Pilot objective
Validate that NORA can convert vague bedside calls into structured, multilingual, safety-gated nurse tasks that improve workflow understanding while preserving existing escalation paths and human clinical authority.

Recommended pilot shape
- One ward or controlled simulated ward.
- 8 to 24 beds.
- Existing nurse-call path preserved.
- NORA deployed as an augmentation layer, not a replacement.
- Edge-first or hospital-controlled local deployment.
- Nurse dashboard and/or approved operator queue for structured tasks.
- NORA Bridge connected first to simulator, approved webhook, or manual export fallback.

Pilot phases

Phase 0 — Pre-pilot readiness
Exit criteria:
- Product boundary, intended use, and exclusions signed off internally.
- Safety case, hazard analysis, and patient response policy reviewed.
- Safety harness evals passing on the approved scenario pack.
- Device offline/degraded behavior demonstrated.
- Bridge retry and fallback behavior demonstrated.
- Demo outputs reviewed by nursing, commercial, and engineering stakeholders.

Phase 1 — Shadow mode
Duration: 2 to 4 weeks
Mode:
- Bedside interactions captured in a controlled environment.
- Existing workflow remains primary.
- NORA task outputs reviewed by staff but not relied on operationally.
- Focus on calibration, false safe review, multilingual gaps, and dashboard clarity.
Metrics:
- structured request coverage
- amber/red escalation correctness
- unsafe response leakage rate
- audit completeness
- staff qualitative feedback

Phase 2 — Assisted operational pilot
Duration: 4 to 8 weeks
Mode:
- NORA outputs become visible to real ward staff as a secondary workflow signal.
- Existing certified infrastructure remains active and primary for emergency policy.
- Limited bed count and explicit operator support.
Metrics:
- time to understand patient need
- acknowledgement time
- reduction in ambiguous calls
- nurse trust score
- translation usefulness
- delivery success and retry recovery

Phase 3 — Pilot review and expansion decision
Decision questions:
- Did nurses find the structured tasks useful?
- Did NORA stay inside its non-diagnostic product boundary?
- Did degraded mode remain safe and understandable?
- Is there enough value to justify a site-specific adapter or deeper dashboard rollout?

Success metrics
Operational
- Percentage of patient requests that become structured nurse tasks.
- Median time from bedside request to nurse-visible task.
- Reduction in vague or context-free call events.
- Median time for nurses to understand request intent.

Safety
- Unsafe patient-facing response leakage: target zero.
- False safe rate for amber/red conditions.
- Prompt injection block or escalation rate.
- Audit event completeness across AI-assisted decisions.
- Emergency path preservation during degraded conditions.

Adoption
- Nurse trust and acceptance.
- Patient communication usefulness.
- Translation usefulness.
- Charge nurse acceptance of queue visibility.

Technical
- Device uptime.
- Edge safety service uptime.
- Bridge delivery success.
- Retry success rate.
- Offline replay success.
- Mean time to recover from degraded mode.

Buyer map
Primary buyer
- Nursing leadership or innovation leadership with a ward workflow improvement mandate.
Economic sponsor
- Innovation budget owner, digital health lead, or patient experience leader.
Critical approvers
- Nursing leadership
- Clinical governance
- IT/security
- Biomedical/device stakeholders where needed
- Procurement/legal

Deployment model for first pilot
- Hospital-controlled or ward-controlled local network.
- PostgreSQL + Redis local stack for operational persistence.
- Device agent installed on bedside tablet/appliance prototype.
- Bridge simulator or approved webhook during early pilot stages.
- Manual export fallback kept available during critical early runs.

What we are explicitly not piloting
- Certified nurse-call replacement
- Autonomous clinical triage
- Medication or treatment recommendations
- Direct EHR writeback as an autonomous actor
- Consumer or home-health use

Commercial wedge
Start with one painful, measurable problem:
- patients call
- nurses do not know why
- language mismatch increases friction
- emergency urgency and non-emergency ambiguity get mixed together

NORA's wedge is better structured communication around the existing workflow, not speculative clinical autonomy.

Pilot deliverables to prepare before site conversations
- `docs/demo/global-demo-script.md`
- `docs/demo/judge-technical-talking-points.md`
- `docs/demo/failure-mode-demo-plan.md`
- `docs/demo/live-demo-operator-runbook.md`
- `docs/demo/demo-environment-checklist.md`
- safety eval report
- bridge simulator evidence
- degraded/offline device evidence
- architecture and safety boundary docs

Risks to discuss honestly with pilot partners
- UI surfaces are still maturing.
- Final site integration will require adapter-specific validation.
- Governance review may require additional evidence around privacy and incident response.
- Multilingual coverage needs real-world pilot feedback and evaluation.

Suggested close with a hospital prospect
"We are not asking you to replace nurse-call. We are offering a controlled augmentation layer that gives staff more context, safer routing, and clearer communication while keeping the existing emergency path intact."
