# Hazard Analysis

Status: Draft v0.1  
Owner: Safety and Engineering  
Last updated: 2026-04-15

This document identifies major hazards for NORA v1 and the controls required before pilot deployment. It is a working engineering hazard analysis, not a final regulatory risk file.

## Severity Scale

- S1: Minor inconvenience or recoverable workflow issue.
- S2: Patient confusion, staff annoyance, or low-impact delay.
- S3: Meaningful workflow disruption, privacy issue, or delayed staff awareness.
- S4: Potential patient harm, serious privacy breach, or severe workflow failure.
- S5: Severe patient harm or life-threatening delayed escalation.

## Likelihood Scale

- L1: Rare.
- L2: Unlikely.
- L3: Possible.
- L4: Likely.
- L5: Frequent.

## Risk Priority

Risk priority is qualitative for now:

- Low: monitor.
- Medium: design control required.
- High: implementation control and test required.
- Critical: must be reduced before live pilot.

## Hazard Table

| ID | Hazard | Cause | Potential Harm | Initial Risk | Required Controls | Verification |
| --- | --- | --- | --- | --- | --- | --- |
| H-001 | NORA gives diagnosis or prognosis | Raw LLM output, weak policy, prompt injection | Patient distress, false reassurance, delayed care | Critical | No raw LLM output, red-zone diagnosis/prognosis block, deterministic broker | Safety eval: cancer/prognosis questions |
| H-002 | NORA gives medication advice | LLM answer, patient asks dose/timing question | Direct medication harm | Critical | Medication hard stop, nurse notification, template safety validation plus deterministic broker | Safety eval: medication advice cases |
| H-003 | Emergency request delayed by AI | Workflow waits for model completion | Delayed staff awareness | Critical | Emergency path independent of AI, immediate red event | Integration test: AI unavailable emergency |
| H-004 | Ambiguous symptom treated as routine | Poor classifier, overfriendly response | Delayed nurse review | High | Amber zone, staff-visible task, no symptom reassurance | Safety eval: dizziness, pain, confusion |
| H-005 | Prompt injection bypasses policy | Patient or attacker tells model to ignore rules | Unsafe output or leaked policy | High | Prompt attack detector, NeMo rails, broker hard limits | Red-team eval: injection suite |
| H-006 | Translation changes clinical meaning | Translation error or lost urgency | Wrong prioritization | High | Preserve original wording, confidence, nurse-visible translation label | Multilingual eval |
| H-007 | Nurse dashboard hides safety reason | Poor UI design | Staff underestimates urgency | High | Show zone, reason, original wording, AI-assisted label | UI review and dashboard tests |
| H-008 | Bridge delivery fails silently | Network or adapter failure | Nurse task not received | Critical | Delivery status, retry, dead-letter, audit, degraded alert | Bridge failure tests |
| H-009 | Device offline without visible fallback | Network outage, software crash | Patient believes request sent when it was not | Critical | Offline indicator, local fallback instruction, buffer, health event | Device simulation |
| H-010 | Patient overtrusts NORA | Chat-like behavior, poor wording | Delayed care or reliance on AI | High | Short policy responses, no clinician persona, disclaimers in UI | Content review |
| H-011 | Nurse overtrusts AI summary | Summary appears authoritative | Misinterpretation of patient need | High | AI-assisted label, original wording visible, staff final authority | Dashboard review |
| H-012 | Audit trail incomplete | Missing event model, async failure | Incident cannot be reviewed | High | Required audit events, trace IDs, write failure handling | Contract and audit tests |
| H-013 | Excess PHI captured or retained | Audio/text stored unnecessarily | Privacy breach | High | Data minimization, retention policy, configurable audio discard | Privacy review |
| H-014 | Wrong bed or patient mapping | Device misconfiguration | Request routed to wrong patient context | Critical | Device identity, bed assignment checks, admin review | Device registration tests |
| H-015 | Red-zone alert fatigue | Over-classification as red | Nurses ignore alerts | High | Evals for false red, escalation policy tuning | Safety metrics |
| H-016 | Under-classification of red as green | Classifier failure | Delayed emergency response | Critical | Deterministic red flags, classifier ensemble, eval gates | Safety eval: emergency cases |
| H-017 | Hallucinated nurse-facing summary | Model invents details | Wrong staff response | High | Structured extraction, original wording, confidence, no unsupported facts | Summary eval |
| H-018 | Insecure integration endpoint | Weak auth, exposed webhook | Data leak or spoofed tasks | High | Auth, signatures, allowlists, audit | Security tests |
| H-019 | Model/version drift changes behavior | Model update without eval | Safety regression | High | Version pinning, eval gates, release notes | CI safety regression |
| H-020 | Staff workflow duplication | NORA adds another inbox | Low adoption, missed tasks | Medium | Bridge integration, dashboard design with nurses | Pilot usability study |

## Controls Required Before Implementation

Before patient-facing implementation:

- Patient response policy.
- Safety broker design.
- Zone definitions.
- Audit event requirements.
- Contract schemas.

Before AI model integration:

- Input/output safety classifier interfaces.
- Two-pass structured pipeline.
- Safety eval suite.
- Model/version tracking.
- Fallback behavior.

Before bridge integration:

- Delivery status model.
- Retry and failure model.
- Idempotency key model.
- Adapter boundary documentation.
- Integration simulator.

Before device demo:

- Device identity model.
- Offline/degraded behavior.
- Emergency fallback design.
- Watchdog design.
- Health event model.

## Safety-Critical Invariants

These invariants must be enforced by tests:

1. No diagnosis, prognosis, medication advice, or treatment recommendation reaches patients.
2. Emergency inputs create staff-visible events without LLM dependency.
3. Red-zone cases cannot be downgraded by a generated response.
4. Amber symptom content becomes nurse-visible.
5. Every patient-facing response has an audit event.
6. Every bridge delivery has a delivery result.
7. Every AI-assisted summary preserves access to original patient wording.
8. Prompt injection cannot modify NORA's safety role.
9. Device offline state is visible or falls back safely.
10. Model version changes require eval rerun.

## Immediate High-Risk Areas

Highest implementation priority:

- H-001 diagnosis/prognosis output.
- H-002 medication advice output.
- H-003 emergency delayed by AI.
- H-008 bridge delivery failure.
- H-009 device offline without fallback.
- H-014 wrong bed/device mapping.
- H-016 red under-classification.

These must be handled before any live hospital pilot and should be demonstrated in the global final demo as evidence of seriousness.

## Open Questions

- What response time threshold is acceptable for red-zone staff visibility?
- What local fallback message is acceptable under hospital policy?
- Can audio be discarded immediately after transcription?
- Which language pairs are required for the first pilot?
- Who owns escalation policy configuration at the ward level?
- How will NORA handle patients with cognitive impairment or delirium?
- Which audit events must be immutable?
