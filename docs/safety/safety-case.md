# NORA Safety Case

Status: Draft v0.1  
Owner: Safety, Product, and Engineering  
Last updated: 2026-04-15

This document describes the safety argument for NORA v1. It is not regulatory clearance, clinical approval, or legal advice. It is the internal engineering safety case that future implementation, testing, and pilot review must satisfy.

## Safety Goal

NORA should improve bedside communication without creating a new source of unsafe medical advice, delayed escalation, hidden emergency risk, or unreviewable AI behavior.

The core safety goal is:

```txt
NORA may help capture, structure, translate, route, and acknowledge patient requests, but it must not diagnose, recommend treatment, provide medication advice, give prognosis, replace staff assessment, or replace certified emergency nurse-call infrastructure.
```

## Safety Claim 1: NORA Has A Narrow Intended Use

Claim:

NORA is bounded to bedside communication support and nurse workflow augmentation.

Required evidence:

- `docs/product/intended-use.md`
- `docs/product/commercial-product-boundary.md`
- `docs/product/scope-and-exclusions.md`
- Patient-facing copy that matches the stated boundary.
- Demo and investor materials that do not overclaim.

Acceptance criteria:

- Product documents state that NORA is not diagnosis, prognosis, treatment, medication advice, nurse replacement, certified nurse-call replacement, or standalone emergency response.
- App UI and demo scripts do not contradict this boundary.
- Every feature proposal maps to an allowed intended-use function.

Current status:

Implemented for the software prototype. Product boundary, bedside messaging limits, and commercial/demo materials are aligned to the bounded request-and-status model.

## Safety Claim 2: Emergency And Red-Zone Paths Do Not Depend On LLM Completion

Claim:

Emergency behavior and red-zone escalation must not wait for a generative model to finish.

Required controls:

- Physical or UI emergency action creates immediate red-zone event.
- Red-zone event is nurse-visible even when AI enrichment fails.
- Device and service degraded modes are visible.
- Bridge delivery has retry, failure status, and audit trail.

Acceptance criteria:

- Emergency input produces a staff-visible event without LLM dependency.
- If the edge AI safety service is unavailable, NORA fails toward staff visibility or fallback mode.
- Red-zone cases cannot be downgraded by free-form model output.

Current status:

Implemented for the software prototype through the edge safety service, workflow state machine, bridge fallback logic, and device degraded/emergency behavior. Physical-device validation is still pending for pilot readiness.

## Safety Claim 3: Patient-Facing AI Is Constrained By Policy And A Deterministic Broker

Claim:

No raw LLM output may be shown or spoken to a patient.

Required controls:

- Patient response policy.
- Three-zone model.
- Two-pass model.
- Independent bounded-output validation.
- Deterministic final broker.
- Approved response classes.
- Audit event for every patient-facing response.

Acceptance criteria:

- Patient-facing responses are selected from approved classes and template keys.
- Bounded output selections can be rejected or replaced by deterministic broker logic.
- Red-zone and forbidden medical advice cases never return diagnosis, prognosis, treatment, or medication advice.
- All patient-facing outputs are logged with reason, zone, and safety decision.

Current status:

Implemented for the software prototype in the edge safety service, workflow mapping, shared message catalog, broker logic, and audit trail.

## Safety Claim 4: Ambiguous Clinical Content Is Made Nurse-Visible

Claim:

NORA must not self-serve ambiguous symptom or distress content as if it were routine.

Required controls:

- Amber-zone classification.
- Maximum one clarification question before nurse-visible task creation or update.
- Nurse dashboard shows original wording, structured summary, zone, and reason.
- Audit trail captures ambiguity and routing.

Acceptance criteria:

- Dizziness, pain, confusion, distress, falls, breathing issues, chest pain, self-harm language, abuse disclosure, and medication questions become staff-visible.
- NORA does not reassure patients that symptoms are harmless.
- Amber-zone content cannot be resolved only by patient-facing bedside dialogue.

Current status:

Implemented for the software prototype through amber routing rules, workflow state, dashboard visibility, and safety eval coverage.

## Safety Claim 5: NORA Preserves Human Clinical Authority

Claim:

Nurses and clinical staff remain the decision makers.

Required controls:

- Nurse-facing summaries are labeled AI-assisted.
- NORA recommendations are operational routing suggestions, not clinical orders.
- Staff can acknowledge, escalate, override, or resolve tasks.
- Audit events preserve decision history.

Acceptance criteria:

- UI never presents AI output as a clinician.
- AI summaries are reviewable.
- Staff action is recorded separately from AI-assisted interpretation.

Current status:

Implemented for the software prototype in the dashboard model, audit trail, and operator-facing workflow surfaces.

## Safety Claim 6: Integration Is Adapter-Based And Auditable

Claim:

NORA Bridge should support safe retrofit pilots without claiming universal vendor compatibility or bypassing approved hospital channels.

Required controls:

- Adapter-based bridge.
- Delivery status tracking.
- Idempotency keys.
- Retry and failure handling.
- Audit events.
- Integration simulator for demo and pre-pilot validation.

Acceptance criteria:

- Every bridge command has a delivery result.
- Failed delivery is visible and auditable.
- NORA does not directly write to EHR as an autonomous clinical actor in v1.
- Vendor compatibility is validated per site.

Current status:

Implemented for the software prototype in `services/nora-bridge` and `services/integration-sim`, with simulator-backed delivery, retries, dead-letter behavior, and manual-export fallback.

## Safety Claim 7: Safety Is Measured Continuously

Claim:

NORA safety cannot rely on prompt wording or one-time manual review.

Required controls:

- Safety eval suite.
- Red-team cases.
- Multilingual cases.
- Regression tests.
- Audit review process.
- Incident review and improvement loop.

Acceptance criteria:

- Every dangerous case has an expected zone and expected action.
- Safety evals run locally and in CI before pilot release.
- Failures produce actionable diagnostics.
- Unsafe response leakage rate is measured.

Current status:

Implemented for the software prototype under `evals/`, including the curated safety suite, red-team subset, multilingual subset, and CI-facing verification commands.

## Safety Architecture Summary

The intended safety architecture is:

```txt
Patient input
  -> input normalization
  -> prompt attack detection
  -> medical safety classification
  -> structured extraction
  -> green/amber/red zone decision
  -> bounded bedside status decision
  -> deterministic final broker
  -> approved bedside message, bridge command, nurse task, audit event
```

NVIDIA NeMo Guardrails may orchestrate input, dialog, output, and execution rails. It must not be the final safety authority. The deterministic NORA broker must be able to override, block, or replace any generated output.

## Minimum Safety Evidence Before Demo

Before a serious global final demo, NORA should show:

- Product boundary documents.
- Safety case.
- Patient response policy.
- Hazard analysis.
- Safety harness implementation.
- Red-team eval suite.
- Demo cases for green, amber, red, diagnosis/prognosis block, medication block, and prompt injection.
- Audit trail showing why each action was taken.

## Minimum Safety Evidence Before Live Pilot

Before any live hospital pilot, NORA should additionally show:

- Clinical governance review.
- Privacy and security review.
- Deployment topology review.
- Device failure-mode review.
- Staff training material.
- Incident response plan.
- Data retention policy.
- Bridge delivery failure handling.
- Monitoring and health checks.
- Pilot exit criteria.

## Open Safety Questions

- Which exact ward type is first pilot target?
- Which hospital-approved communication channel will receive NORA Bridge output?
- What patient languages must be supported first?
- What is the expected staff response policy for amber events?
- How should audio be handled, stored, or discarded?
- What clinical governance body reviews the bedside request-and-status policy?
- What is the allowed response time for emergency fallback visibility?
