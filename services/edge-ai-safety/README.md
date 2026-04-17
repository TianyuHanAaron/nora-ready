# Edge AI Safety Service

Owner: Safety + Edge AI Engineering
Status: Initial production-shaped harness implemented
Last updated: 2026-04-15

This service implements the first NORA ward-edge safety harness for bedside text input.

Implemented responsibilities:
- Input normalization
- Prompt attack detection
- Medical safety classification
- Pass 1 structured extraction with JSON-only output
- Green / amber / red zone decision
- Pass 2 bounded response-class and template selection
- Optional NeMo Guardrails orchestration trace for input, dialog, output, and execution rails
- Template safety validation
- Deterministic final broker override
- Audit event emission
- Deterministic degraded fallback when models are unavailable

Code layout:
- `src/nora_edge_ai_safety/models.py`: typed internal event and decision models
- `src/nora_edge_ai_safety/interfaces.py`: explicit stage interfaces
- `src/nora_edge_ai_safety/classification.py`: fallback implementations for normalizer, detectors, extractor, zone classifier, bounded response selector, and template validator
- `src/nora_edge_ai_safety/audit.py`: deterministic broker and audit emitter
- `src/nora_edge_ai_safety/adapters.py`: optional model adapter scaffolding, including NeMo Guardrails bypass/runtime adapter and PydanticAI status hooks
- `src/nora_edge_ai_safety/pipeline.py`: harness orchestration entrypoint
- `src/nora_edge_ai_safety/app.py`: optional FastAPI wrapper if FastAPI is installed
- `nemo/`: readable NeMo Guardrails starter config and dry-run scenarios
- `tests/test_harness.py`: executable scenario coverage for core green/amber/red cases
- `tests/test_nemo_guardrails.py`: executable NeMo optional-adapter and bypass coverage

Current runtime stance:
- The repo intentionally avoids a hard dependency on FastAPI or model runtimes until the Python edge service environment is installed.
- The harness runs with stdlib-only Python for local smoke validation.
- The repo now includes a stdlib HTTP server for software-prototype demos, so the TypeScript stack can call the Python harness without FastAPI.
- NeMo Guardrails is optional orchestration only. The deterministic Python broker remains final authority.
- PydanticAI is treated as an optional typed adapter layer for Pass 1 structured extraction and Pass 2 bounded selection, not as the final broker.
- If `nemoguardrails` is not installed, the harness safely bypasses NeMo and continues with deterministic Python logic.
- If `nemoguardrails` is installed, the adapter can expose the configured rails and optionally attempt runtime invocation without changing broker authority.

Current output contract:
- `allowedResponseSelection`: selected `responseClass` and `templateKey`
- `templateSafetyValidation`: policy validation result for the selected bounded output
- `patientResponseDecision`: final broker-approved `responseClass`, `templateKey`, `displayText`, optional `speechText`, escalation action, and nurse-visibility flags

How to run executable tests now:
- `python3 -m unittest services/edge-ai-safety/tests/test_harness.py services/edge-ai-safety/tests/test_nemo_guardrails.py`

How to enable the HTTP service later:
1. For the repo's software-prototype mode, run the stdlib server:
   - `PYTHONPATH=services/edge-ai-safety/src python3 -m nora_edge_ai_safety.http_server`
2. Health endpoint:
   - `http://127.0.0.1:4020/health`
3. Assess endpoint:
   - `http://127.0.0.1:4020/assess`
4. If you want FastAPI/OpenAPI later, keep `create_app()` from `nora_edge_ai_safety.app` as the framework-backed option.

How to enable NeMo later:
1. Install a pinned `nemoguardrails` version in the Python service environment.
2. Review and tune the files under `services/edge-ai-safety/nemo/`.
3. Construct `OptionalNemoGuardrailsAdapter(invoke_runtime=True)` in harness wiring for a NeMo-enabled environment.
4. Keep broker tests and blocked-content tests mandatory.

Next production steps:
- Add Pydantic models aligned directly to the JSON Schemas.
- Add optional PydanticAI-backed extractor/selector runtime wiring once the Python environment includes `pydantic-ai`.
- Add FastAPI package wiring and OpenAPI docs.
- Swap fallback detectors with ONNX / ShieldGemma / Prompt Guard adapters.
- Bind NeMo execution rails to real workflow actions only after those contracts exist.
- Emit nurse-task and bridge-command contracts directly to workflow.
- Add multilingual safety-eval fixtures under `evals/` and CI gates.
