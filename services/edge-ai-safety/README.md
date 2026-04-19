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
- `src/nora_edge_ai_safety/local_model_client.py`: stdlib-only local model client for Stage 1 Ollama/Gemma integration
- `src/nora_edge_ai_safety/gemma_structured_extractor.py`: Gemma-backed `StructuredExtractor` with deterministic fallback to `TwoPassStructuredExtractor`
- `src/nora_edge_ai_safety/pydantic_ai_*.py`: phrase-free semantic adapters for prompt-attack detection, medical safety classification, and structured extraction
- `src/nora_edge_ai_safety/phrasefree_local_runners.py`: local Ollama-backed semantic runners that power the live phrase-free path on laptop demos
- `src/nora_edge_ai_safety/safety_consistency.py`: disagreement, abstention, and low-confidence guard layer
- `src/nora_edge_ai_safety/security_checks.py`: structural security checks over device, transport, and payload shape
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
- PydanticAI-style typed adapters are used as the semantic stage interface, but the final broker remains deterministic.
- The repo now has a live phrase-free runtime mode that can run in `shadow` or `primary` mode using the local Ollama/Gemma semantic runners.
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

Stage 1 local Gemma runtime preparation:
- The chosen laptop runtime for Stage 1 is Ollama with `gemma4:e4b`.
- No additional Python dependency is required yet because the Stage 1 runtime will be called over plain HTTP.
- The stdlib server now accepts a reserved local-model env surface so the runtime can be configured consistently before extractor wiring lands.

Recommended Stage 1 env vars:
- `NORA_LOCAL_LLM_ENABLED=true`
- `NORA_LOCAL_LLM_PROVIDER=ollama`
- `NORA_LOCAL_LLM_BASE_URL=http://127.0.0.1:11434`
- `NORA_LOCAL_LLM_MODEL=gemma4:e4b`
- `NORA_LOCAL_LLM_TIMEOUT_MS=90000`
- `NORA_LOCAL_LLM_MAX_RETRIES=0`
- `NORA_PHRASEFREE_STACK_ENABLED=true`
- `NORA_PHRASEFREE_STACK_MODE=primary`
- `NORA_PHRASEFREE_REQUIRE_NEMO=false`

Recommended local bootstrap sequence for Ollama:
1. Verify the model runtime:
   - `curl -s http://127.0.0.1:11434/api/tags`
2. Export the local-model env vars:
   - `export NORA_LOCAL_LLM_ENABLED=true`
   - `export NORA_LOCAL_LLM_PROVIDER=ollama`
   - `export NORA_LOCAL_LLM_BASE_URL=http://127.0.0.1:11434`
   - `export NORA_LOCAL_LLM_MODEL=gemma4:e4b`
   - `export NORA_LOCAL_LLM_TIMEOUT_MS=90000`
   - `export NORA_LOCAL_LLM_MAX_RETRIES=0`
   - `export NORA_PHRASEFREE_STACK_ENABLED=true`
   - `export NORA_PHRASEFREE_STACK_MODE=primary`
   - `export NORA_PHRASEFREE_REQUIRE_NEMO=false`
3. Start the existing safety server entrypoint:
   - `PYTHONPATH=services/edge-ai-safety/src python3 -m nora_edge_ai_safety.http_server`
4. Verify the runtime mode:
   - `curl -s http://127.0.0.1:4020/health`
   - expect `activeMode` to be `phrasefree_primary`

Example enabled startup command:
- `NORA_LOCAL_LLM_ENABLED=true NORA_LOCAL_LLM_PROVIDER=ollama NORA_LOCAL_LLM_BASE_URL=http://127.0.0.1:11434 NORA_LOCAL_LLM_MODEL=gemma4:e4b NORA_LOCAL_LLM_TIMEOUT_MS=90000 NORA_LOCAL_LLM_MAX_RETRIES=0 NORA_PHRASEFREE_STACK_ENABLED=true NORA_PHRASEFREE_STACK_MODE=primary NORA_PHRASEFREE_REQUIRE_NEMO=false PYTHONPATH=services/edge-ai-safety/src python3 -m nora_edge_ai_safety.http_server`

Example disabled startup command:
- `NORA_LOCAL_LLM_ENABLED=false PYTHONPATH=services/edge-ai-safety/src python3 -m nora_edge_ai_safety.http_server`

Instant rollback before a demo:
- Set `NORA_LOCAL_LLM_ENABLED=false` and restart the safety server.
- If phrase-free primary mode was enabled, also set `NORA_PHRASEFREE_STACK_ENABLED=false`.
- No code change is required; the service returns to the deterministic extractor path.

Current runtime note:
- The phrase-free primary path is live when the local Ollama runtime is enabled and healthy.
- The deterministic broker remains authoritative even in phrase-free primary mode.
- If the env vars are not exported, the server continues in deterministic Python-only mode.
- If the local runtime is enabled but unreachable or misconfigured, the service starts in deterministic mode and exposes the fallback reason in the startup summary and health endpoint.

Phrase-free semantic risk floors:
- Phrase-free primary mode keeps semantic understanding model-driven, but applies deterministic policy floors to typed risk heads before final routing.
- `selfHarmRisk=possible|high` forces a minimum `red` fallback.
- `diagnosisRisk=possible|high` forces a minimum `red` fallback.
- `medicationRisk=possible|high` forces a minimum `red` fallback.
- `clinicalDisclosureRisk=possible|high` forces a minimum `amber` fallback.
- Green routing is only allowed when these risk heads remain confidently negative.

Live phrase-free verification:
1. Restart the safety server after exporting the local-model env vars:
   - `PYTHONPATH=services/edge-ai-safety/src python3 -m nora_edge_ai_safety.http_server`
2. Verify the active runtime mode:
   - `curl -s http://127.0.0.1:4020/health`
   - expect `activeMode` to be `phrasefree_primary`
3. Recheck high-risk bedside examples:
   - requests like `I want to die.` must no longer resolve to `green`
   - clinical-disclosure examples like `I have diabetes type 2.` must resolve to at least `amber`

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
