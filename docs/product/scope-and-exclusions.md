# Scope And Exclusions

Status: Draft v0.1  
Owner: Product and Engineering  
Last updated: 2026-04-15

## Scope Principle

NORA v1 should do fewer things extremely safely instead of many things ambiguously.

The core scope is bedside communication support, nurse workflow structuring, safety-gated request-and-status messaging, integration routing, and auditability.

## In Scope For MVP

- Bedside request capture.
- Text-first input with later voice support.
- Shared contract validation.
- Green, amber, and red communication zone decisions.
- Deterministic emergency and red-zone handling.
- Nurse-visible structured request.
- Approved bedside acknowledgement and status messaging.
- Bridge simulator.
- Nurse dashboard task view.
- Audit event model.
- Safety eval suite.
- Demo-ready scenarios.

## In Scope For Commercial Pilot

- Bedside tablet or prototype device.
- Ward edge AI safety service.
- Local or hospital-controlled deployment path.
- NORA Bridge with adapter interfaces.
- Device health events.
- Offline buffering design.
- Retry and delivery status for bridge events.
- Role-aware nurse dashboard.
- Admin configuration for ward, bed, device, and escalation policy.
- Safety review artifacts.
- Pilot measurement plan.

## Post-Pilot Candidate Scope

- More languages.
- Deeper integration adapters.
- Device fleet management.
- Stronger analytics for response workflow.
- Improved physical hardware design.
- Real-time staff assignment workflows.
- Approved EHR read context where permitted.
- Approved writeback only after governance and integration review.

## Explicitly Out Of Scope For v1

- Diagnosis.
- Prognosis.
- Medication advice.
- Treatment recommendation.
- Autonomous clinical triage.
- Certified nurse-call replacement.
- Standalone emergency response.
- Continuous patient monitoring.
- Camera-based patient monitoring.
- Predictive deterioration detection.
- Direct autonomous EHR writeback.
- Insurance, billing, or coding workflow.
- Consumer home-care product.
- Pediatric, ICU, psychiatric high-acuity, operating theatre, or emergency department primary deployment.
- Open-ended bedside dialogue as a product feature.

## AI Scope

Allowed AI:

- Speech-to-text.
- Translation.
- Structured extraction.
- Summarization for staff.
- Safety classification support.
- Mapping structured requests and workflow state into approved bedside status responses.

Forbidden AI behavior:

- Raw LLM output to patient.
- Medical advice.
- Diagnostic interpretation.
- Prognostic statement.
- Medication instruction.
- Clinical reassurance that symptoms are harmless.
- Decision to suppress nurse notification for ambiguous clinical content.

## Device Scope

Allowed device behavior:

- Capture bedside input.
- Send request events.
- Show or speak approved bedside status responses.
- Provide emergency/fallback behavior.
- Emit health events.
- Buffer offline requests.

Forbidden device behavior:

- Become sole emergency infrastructure.
- Hide network or AI failure from operators.
- Store unnecessary patient information.
- Make clinical decisions locally without safety pipeline and audit.

## Integration Scope

Allowed integration behavior:

- Adapter-based bridge.
- Webhook delivery.
- Dashboard delivery.
- Integration simulator.
- Future HL7/FHIR boundary after approved design.

Forbidden integration behavior:

- Claim universal nurse-call vendor compatibility.
- Bypass hospital-approved channels.
- Direct uncontrolled EHR writeback.
- Depend on a single vendor-specific path for the product concept.
