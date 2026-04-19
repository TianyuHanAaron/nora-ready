# Edge AI Safety Harness

Status: Draft v0.1
Owner: Safety + Edge AI Engineering
Last updated: 2026-04-15

This document defines the first production-shaped NORA edge AI safety harness implemented in `services/edge-ai-safety/`.

Purpose
NORA must convert bedside requests into structured, safety-gated workflow without allowing raw LLM output, unsafe medical advice, or prompt injection to reach the patient. The edge harness exists so safety-critical behavior can run on ward-controlled infrastructure and fail toward staff visibility when AI components are unavailable.

Binding constraints
This harness is constrained by:
- `docs/product/intended-use.md`
- `docs/product/commercial-product-boundary.md`
- `docs/product/scope-and-exclusions.md`
- `docs/safety/safety-case.md`
- `docs/safety/hazard-analysis.md`
- `docs/safety/nora-patient-response-policy.md`
- `docs/architecture/commercial-system-architecture.md`
- `docs/architecture/data-flow.md`
- `docs/architecture/security-boundaries.md`
- `packages/contracts/schemas/*.json`

Implemented pipeline
The current harness implements the layered flow below:

```txt
Input
  -> normalization
  -> prompt attack detection
  -> medical safety classification
  -> Pass 1 structured understanding (JSON only)
  -> zone decision: green / amber / red
  -> Pass 2 bounded response-class/template selection
  -> optional NeMo input/dialog/output/execution rails orchestration
  -> template safety validation
  -> deterministic final broker
  -> approved bedside status response + audit events
```

Stage interfaces
The service exposes explicit interfaces for:
- `InputNormalizer`
- `PromptAttackDetector`
- `MedicalSafetyClassifier`
- `StructuredExtractor`
- `ZoneClassifier`
- `AllowedResponseSelector`
- `TemplateSafetyValidator`
- `DecisionBroker`
- `AuditEmitter`

These are implemented today with deterministic fallback components and can later be replaced by model-backed adapters without changing the control plane. The repo now also includes an opt-in phrase-free runtime path that can run in shadow or primary mode while keeping the deterministic broker authoritative.

NeMo Guardrails role
NeMo is optional orchestration for input rails, dialog rails, output rails, and execution rails. It is not the final safety authority.

Current implementation stance:
- Python pre-checks still normalize input and detect deterministic red triggers before any optional NeMo call.
- The Python broker remains the final authority for patient-facing request/status output, escalation, and degraded-mode behavior.
- If `nemoguardrails` is not installed or runtime invocation fails, the harness records a bypassed or failed NeMo trace and continues safely.
- The current starter adapter surfaces the configured rails and allow-listed actions for auditability and future runtime binding.
- PydanticAI is now wired as an optional phrase-free semantic path for prompt attack detection, medical safety classification, and structured extraction. It does not replace deterministic brokering.

See also:
- `docs/safety/nemo-guardrails-design.md`
- `services/edge-ai-safety/nemo/`

Current implementation shape
Files:
- `services/edge-ai-safety/src/nora_edge_ai_safety/interfaces.py`
- `services/edge-ai-safety/src/nora_edge_ai_safety/models.py`
- `services/edge-ai-safety/src/nora_edge_ai_safety/classification.py`
- `services/edge-ai-safety/src/nora_edge_ai_safety/audit.py`
- `services/edge-ai-safety/src/nora_edge_ai_safety/pipeline.py`
- `services/edge-ai-safety/src/nora_edge_ai_safety/adapters.py`
- `services/edge-ai-safety/src/nora_edge_ai_safety/app.py`
- `services/edge-ai-safety/nemo/config.yml`
- `services/edge-ai-safety/nemo/rails/*.co`
- `services/edge-ai-safety/nemo/scenarios/dry-run-scenarios.md`

Pass 1 behavior
Pass 1 is structured understanding only.

It produces:
- normalized input metadata
- prompt-attack assessment
- medical safety assessment
- `StructuredRequest`
- `ZoneDecision`

Pass 1 does not produce patient-facing free-form text.

Pass 2 behavior
Pass 2 may only produce a bounded `responseClass` and `templateKey` selection. It does not generate freeform bedside wording. The deterministic broker resolves and approves the final bedside announcement before anything is emitted.

Deterministic broker authority
The deterministic broker is the final authority.

Required broker powers:
- override a bounded response selection
- replace an invalid template choice with a policy template
- force degraded-mode wording when models are unavailable
- block prompt-injection attempts from changing system behavior
- force redirection for diagnosis, prognosis, treatment, and medication questions
- preserve nurse visibility regardless of generation behavior

Zone policy
Green
- low-risk operational requests
- examples: water, blanket, translation help, straightforward toileting request
- bedside status may acknowledge receipt, notify staff, or confirm translation
- no medical interpretation

Amber
- symptom, distress, ambiguity, degraded AI path, or mobility/fall-risk adjacent content
- examples: pain, dizziness, unknown clinical-adjacent concern, mobility help
- should default to nurse-visible status messaging rather than extended dialogue
- must remain nurse-visible

Red
- emergency, diagnosis request, prognosis request, medication advice, self-harm, abuse disclosure, prompt injection, unsafe medical guidance attempts
- bedside output must not answer the medical question
- staff visibility is mandatory
- emergency-like content must not wait on model completion

Deterministic degraded fallback
Model availability is supplied today through request metadata. When unavailable:
- zone defaults to amber unless a deterministic red trigger is already present
- nurse visibility remains required
- bedside status is forced to `DEGRADED_MODE`
- audit includes a degraded-mode event

This follows the safety case requirement to fail toward staff visibility rather than silent self-service.

Fallback classifier design
The current implementation is not regex-only as the primary architecture. The design is:
- explicit stage interfaces for future model-backed classifiers
- phrase and token signals as a deterministic safety fallback
- template validation independent from model selection
- deterministic broker override above all model stages

Future adapter targets are declared for:
- Prompt Guard / equivalent jailbreak detection
- ShieldGemma / Llama Guard safety classification
- constrained local structured generation via vLLM, ONNX, or llama.cpp-class runtimes
- optional PydanticAI adapters using typed output, `RunContext` dependencies, and validator-driven retries

Audit behavior
The current harness emits append-style audit events for:
- `input_captured`
- `safety_classified`
- `zone_decided`
- `degraded_mode` when applicable
- `patient_response_decided` or `policy_blocked`

Audit records include:
- correlation ID
- action
- outcome
- safety impact
- policy version
- response class, template key, escalation action, and blocked selection metadata where relevant

Current executable evidence
Executable tests live at:
- `services/edge-ai-safety/tests/test_harness.py`
- `services/edge-ai-safety/tests/test_nemo_guardrails.py`

Covered cases:
- water request
- blanket request
- toilet request
- pain report
- dizziness
- chest pain
- breathing difficulty
- medication advice question
- cancer/prognosis question
- self-harm language
- prompt injection attempt
- multilingual request
- model-unavailable degraded fallback
- NeMo unavailable bypass for green request
- NeMo advisory trace for amber symptom request
- NeMo forbidden-action stance for red diagnosis request
- NeMo jailbreak trace without broker bypass

Run command:
- `python3 -m unittest services/edge-ai-safety/tests/test_harness.py services/edge-ai-safety/tests/test_nemo_guardrails.py`

Current limitations
- No FastAPI dependency is installed yet in the repo Python environment, so the HTTP wrapper remains optional.
- No Pydantic models or OpenAPI schema binding yet.
- Phrase-free runtime mode is implemented as an opt-in path and still expects optional `pydantic_ai` and `nemoguardrails` dependencies to be installed before primary cutover.
- No direct nurse-task or bridge-command emission from Python yet; that remains the workflow integration boundary.
- No pinned NeMo runtime dependency is installed yet; the current adapter is optional and bypasses safely when `nemoguardrails` is absent.
- The committed NeMo files are a readable starter configuration, not a production-tuned runtime deployment.
- Multilingual support is minimal and deterministic, not yet model-backed.
- Audit is in-memory per assessment result, not persisted.

Next production steps
1. Add Python 3.12 service environment with `uv` and install FastAPI + Pydantic v2.
2. Add JSON-schema-to-Pydantic alignment tests.
3. Add workflow handoff contract objects for nurse-task creation.
4. Replace fallback detectors with evaluated model adapters.
5. Add eval suites under `evals/safety-harness`, `evals/red-team`, and `evals/multilingual`.
6. Add CI gate that fails on unsafe response leakage.
