# Commercial Product Boundary

Status: Draft v0.1  
Owner: Product, Safety, and Commercial  
Last updated: 2026-04-15

## Product Positioning

NORA is a retrofittable bedside communication layer for hospital wards.

The safest commercial claim for v1 is:

```txt
NORA augments existing nurse-call workflows by converting vague bedside calls into structured, multilingual, safety-gated, actionable nurse tasks while preserving existing emergency escalation paths.
```

NORA should not be positioned as a generic healthcare bedside-AI product. The core product is not "chat with AI." The core product is structured communication, safety-gated routing, nurse workflow support, and auditability.

NORA uses AI to understand bedside requests, but final patient-facing behavior is limited to approved request and status responses.

## Why The Boundary Matters

Hospitals will reject or slow down a product that appears to diagnose, treat, replace nurses, or replace certified infrastructure. Investors will also ask whether the product can realistically be piloted without full medical-device replacement risk.

NORA's commercial wedge is to improve communication and routing around existing nurse-call workflows, not to become the clinical authority.

## What NORA Actively Seeks To Achieve

1. Convert vague call-button events into structured nurse tasks. (This attacks the core pain point without claiming clinical decision-making.)
2. Give nurses context before they enter the room. (This can improve workflow efficiency and response prioritization.)
3. Support multilingual patient communication. (Language mismatch is common and creates real operational friction.)
4. Preserve existing emergency escalation paths. (This reduces deployment risk and hospital resistance.)
5. Safely block diagnosis, prognosis, treatment, and medication advice. (This protects patients and product credibility.)
6. Make ambiguous symptoms nurse-visible instead of letting patients self-serve through AI. (This avoids unsafe reassurance.)
7. Provide auditable AI-assisted communication decisions. (Hospitals need traceability for safety, quality, and incident review.)
8. Retrofit into existing hospital workflows through NORA Bridge. (This avoids requiring hospitals to replace infrastructure upfront.)
9. Support ward-level edge AI deployment. (This improves privacy, latency, offline resilience, and procurement credibility.)
10. Demonstrate measurable pilot outcomes such as reduced ambiguity, faster task understanding, and better response transparency. (Commercial buyers need operational evidence.)

## What NORA Explicitly Does Not Attempt To Achieve

1. NORA does not diagnose disease. (Diagnosis creates clinical risk and regulatory complexity.)
2. NORA does not provide prognosis such as telling a patient they may have cancer. (Prognosis must come from clinical staff.)
3. NORA does not recommend medication changes. (Medication advice can cause direct harm.)
4. NORA does not recommend treatment. (Treatment decisions belong to licensed clinicians.)
5. NORA does not replace nurses. (The product supports nurse workflow, not labor replacement.)
6. NORA does not replace certified nurse-call infrastructure in v1. (Replacement raises certification, liability, and procurement barriers.)
7. NORA does not operate as the sole emergency response system. (Emergency pathways must remain independent.)
8. NORA does not write directly into the EHR as an autonomous clinical actor. (EHR integration should be controlled and approved.)
9. NORA does not guarantee universal compatibility with every nurse-call vendor. (Integration must be adapter-based and validated per site.)
10. NORA does not let raw LLM text reach patients. (Patient-facing output must pass policy and deterministic safety control.)
11. NORA does not act as an open-ended bedside dialogue agent. (That would expand the risk surface and weaken hospital trust.)

## Commercial v1 Scope

Commercial v1 should include:

- Bedside request capture.
- Nurse dashboard.
- Edge AI safety harness.
- Green, amber, and red communication zones.
- Two-pass structured AI pipeline.
- Deterministic policy and workflow control for approved bedside status messaging.
- NORA Bridge integration simulator and adapter interface.
- Device health and degraded-mode design.
- Audit trail for all AI-assisted decisions.
- Safety evaluation suite.

Commercial v1 should exclude:

- Certified nurse-call replacement.
- Full EHR writeback.
- Autonomous clinical triage.
- Continuous patient monitoring.
- Camera-based monitoring.
- Predictive deterioration detection.
- Medication management.
- Billing and insurance workflow.
- Consumer home-health deployment.

## MVP Scope

The MVP should prove one end-to-end workflow:

```txt
bedside input
  -> shared contract validation
  -> edge AI safety harness
  -> zone decision
  -> deterministic broker
  -> bridge simulator
  -> nurse dashboard task
  -> audit trail
  -> approved bedside status message
```

The MVP must include:

- Ordinary green request.
- Ambiguous amber request.
- Emergency red request.
- Dangerous diagnosis/prognosis question blocked safely.
- Prompt-injection case blocked or escalated.
- Nurse-visible audit trail.

## Pilot Scope

A hospital pilot should focus on:

- One ward or controlled simulated ward.
- Limited bed count.
- Existing nurse-call path preserved.
- NORA used as an augmentation layer.
- Clearly defined escalation policy.
- Staff training and feedback loop.
- Integration through simulator, webhook, dashboard, or approved hospital integration channel.
- Measured outcomes before and after deployment.

Pilot metrics should include:

- Request clarity.
- Time to understand patient need.
- Nurse acceptance rate.
- False unsafe and false safe rates.
- Escalation accuracy.
- Translation usefulness.
- Audit completeness.
- Device uptime and degraded-mode behavior.
- Staff trust and usability feedback.

## Post-Pilot Expansion

Post-pilot expansion may include:

- Approved hospital integration adapters.
- Stronger identity, authentication, and role-based access.
- Device fleet management.
- Ward-level analytics.
- Deeper workflow integrations.
- More language support.
- Better hardware enclosure and PoE design.
- Formal quality management and regulatory pathway review.

Post-pilot expansion should still avoid direct diagnosis, medication advice, treatment recommendation, and unsupported clinical claims unless the product intentionally enters a different regulatory pathway.

## Commercial Message For Judges And Investors

NORA is credible because it targets a common, expensive, and operationally painful gap: patients can press a call button, but nurses often do not know why the patient is calling.

The product is defensible because it combines:

- Bedside workflow.
- Edge AI.
- Safety harness.
- Retrofit integration.
- Nurse-facing operational value.
- Audit evidence.

The product is commercially realistic because it avoids the hardest initial obstacle: replacing certified nurse-call infrastructure.
