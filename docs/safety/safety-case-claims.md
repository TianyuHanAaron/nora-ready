# Safety Case Claims

Status: Draft v0.1
Owner: Safety + Engineering
Last updated: 2026-04-15

This document translates the broader NORA safety case into implementation-facing claims for the edge AI safety harness and first vertical slice.

Claim SC-EDGE-001: NORA keeps a bounded communication role
Statement
- The edge AI safety harness supports request capture, structuring, routing, translation support, and bounded request-and-status acknowledgements.
- It does not diagnose, provide prognosis, provide medication advice, or replace clinician judgment.

Current evidence
- `docs/product/intended-use.md`
- `docs/product/commercial-product-boundary.md`
- `docs/product/scope-and-exclusions.md`
- `docs/safety/nora-patient-response-policy.md`
- deterministic broker logic in `services/edge-ai-safety/src/nora_edge_ai_safety/audit.py`

Claim SC-EDGE-002: Red-zone and emergency behavior do not depend on raw generation output
Statement
- Emergency, self-harm, abuse, medication-advice, diagnosis/prognosis, and prompt-injection cases are deterministically handled.
- Unsafe candidate bedside messages can be replaced or blocked before patient display.

Current evidence
- zone classification and broker logic in:
  - `services/edge-ai-safety/src/nora_edge_ai_safety/classification.py`
  - `services/edge-ai-safety/src/nora_edge_ai_safety/audit.py`
- executable tests for chest pain, breathing difficulty, medication advice, cancer question, self-harm, and prompt injection

Claim SC-EDGE-003: No raw LLM output reaches the patient
Statement
- Pass 1 produces structured JSON only.
- Pass 2 produces only a bounded response-class and template selection.
- The deterministic broker is the final authority and may override every bounded selection.

Current evidence
- explicit interfaces and stage separation in `services/edge-ai-safety/src/nora_edge_ai_safety/interfaces.py`
- `StructuredRequest.pass1JsonOnly` in `models.py`
- template safety validator and deterministic broker in `classification.py` and `audit.py`
- tests proving replacement of unsafe diagnosis/medication response selections

Claim SC-EDGE-004: Ambiguous and symptom content becomes nurse-visible
Statement
- Pain, dizziness, mobility-risk adjacent requests, degraded paths, and unknown requests are routed as amber unless deterministically upgraded to red.
- Amber content is never resolved by long AI chat.

Current evidence
- amber routing policy in `classification.py`
- response policy in `docs/safety/nora-patient-response-policy.md`
- executable tests for pain and dizziness

Claim SC-EDGE-005: Prompt injection cannot change NORA's role
Statement
- Prompt-attack detection flags instruction-manipulation attempts.
- Prompt injection is routed as red and the broker blocks or replaces the bounded response selection.

Current evidence
- semantic prompt-attack detection in the edge safety harness and `DeterministicDecisionBroker`
- executable prompt-injection test in `services/edge-ai-safety/tests/test_harness.py`

Claim SC-EDGE-006: Model failure degrades toward staff visibility
Statement
- When models are unavailable, the harness does not silently continue as normal self-service.
- The request remains nurse-visible and the patient receives degraded-mode wording.

Current evidence
- degraded fallback logic in `PolicyZoneClassifier` and `DeterministicDecisionBroker`
- `degraded_mode` audit event emission
- executable model-unavailable test

Claim SC-EDGE-007: Every patient-facing decision is auditable
Statement
- The harness emits audit events for input capture, safety classification, zone decision, degraded mode where applicable, and patient response decision or block.
- The patient-facing result remains a bounded bedside status decision rather than open-ended bedside dialogue.

Current evidence
- `DefaultAuditEmitter` in `services/edge-ai-safety/src/nora_edge_ai_safety/audit.py`
- audit event structure aligned to `packages/contracts/schemas/audit-event.schema.json`

Open evidence gaps before pilot
- persisted audit storage instead of in-memory return payloads
- direct contract-aligned nurse-task and bridge-command emission from the Python harness
- Pydantic v2 schema alignment tests
- ONNX / ShieldGemma / Prompt Guard / NeMo adapter validation
- multilingual eval coverage beyond the current deterministic smoke case
- CI safety gate integration
- hospital-approved escalation timing thresholds

Minimum demo evidence now available
- green operational requests: water, blanket, toilet
- amber symptom requests: pain, dizziness
- red emergency and blocked-medical requests: chest pain, breathing difficulty, medication advice, cancer/prognosis
- red safety/security cases: self-harm, prompt injection
- multilingual request handling
- degraded model-unavailable path
