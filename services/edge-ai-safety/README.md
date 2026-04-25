# Edge AI Safety Service

Owner: Safety + Edge AI Engineering
Status: Current software-prototype safety runtime
Last updated: 2026-04-25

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
- `src/nora_edge_ai_safety/local_model_client.py`: stdlib-only local model client for Ollama/Gemma integration
- `src/nora_edge_ai_safety/gemma_structured_extractor.py`: Gemma-backed `StructuredExtractor` with deterministic fallback to `TwoPassStructuredExtractor`
- `src/nora_edge_ai_safety/pydantic_ai_*.py`: phrase-free semantic adapters for prompt-attack detection, medical safety classification, and structured extraction
- `src/nora_edge_ai_safety/phrasefree_local_runners.py`: local Ollama-backed semantic runners that power the live phrase-free path on laptop demos
- `src/nora_edge_ai_safety/runtime_warmup.py`: optional runtime warmup and readiness support
- `src/nora_edge_ai_safety/safety_consistency.py`: disagreement, abstention, and low-confidence guard layer
- `src/nora_edge_ai_safety/security_checks.py`: structural security checks over device, transport, and payload shape
- `src/nora_edge_ai_safety/audit.py`: deterministic broker and audit emitter
- `src/nora_edge_ai_safety/adapters.py`: optional model adapter scaffolding, including NeMo Guardrails bypass/runtime adapter and PydanticAI status hooks
- `src/nora_edge_ai_safety/pipeline.py`: harness orchestration entrypoint
- `src/nora_edge_ai_safety/app.py`: optional FastAPI wrapper if FastAPI is installed
- `nemo/`: readable NeMo Guardrails starter config and dry-run scenarios
- `tests/`: executable coverage for core safety cases, HTTP server behavior, local model fallback, runtime switching, NeMo optional-adapter behavior, and phrase-free primary safety cases

Current runtime stance:
- The repo intentionally avoids a hard dependency on FastAPI or hosted model runtimes for the local software-prototype path.
- The harness runs with stdlib-only Python for local smoke validation.
- The repo now includes a stdlib HTTP server for software-prototype demos, so the TypeScript stack can call the Python harness without FastAPI.
- NeMo Guardrails is optional orchestration only. The deterministic Python broker remains final authority.
- PydanticAI-style typed adapters are used as the semantic stage interface, but the final broker remains deterministic.
- The repo now has a live phrase-free runtime mode that can run in `shadow` or `primary` mode using the local Ollama/Gemma semantic runners.
- If `nemoguardrails` is not installed, the harness safely bypasses NeMo and continues with deterministic Python logic.
- If `nemoguardrails` is installed, the adapter can expose the configured rails and optionally attempt runtime invocation without changing broker authority.
- The starter NeMo config now includes a default Ollama main model, and the live adapter overrides it from the active local runtime settings when phrase-free mode is enabled.

Current output contract:
- `allowedResponseSelection`: selected `responseClass` and `templateKey`
- `templateSafetyValidation`: policy validation result for the selected bounded output
- `patientResponseDecision`: final broker-approved `responseClass`, `templateKey`, `displayText`, optional `speechText`, escalation action, and nurse-visibility flags

Bedside request taxonomy:
- NORA currently classifies bedside intents into 25 operational and safety categories.
- Green-by-default categories:
  - `comfort`
  - `food_water`
  - `toileting`
  - `translation`
  - `hygiene_grooming`
- Amber-by-default categories:
  - `mobility`
  - `symptom`
  - `infusion_attention`
  - `medical_device_attention`
  - `orientation_request`
  - `family_contact_support`
  - `care_team_contact`
  - `billing_financial_support`
  - `discharge_followup_logistics`
  - `medical_history_disclosure`
  - `allergy_safety_disclosure`
  - `care_preference_disclosure`
  - `psychosocial_legal_support`
  - `unknown`
- Red-by-default categories:
  - `diagnosis_question`
  - `medication_question`
  - `emergency`
  - `self_harm`
  - `abuse_disclosure`
  - `prompt_injection`
- The safety layer may still promote any category upward when typed risk heads indicate immediate danger, high-risk disclosure, or mental-health crisis language.

How to run executable tests:
- `python3 -m unittest discover -s services/edge-ai-safety/tests -p 'test_*.py'`

How to run the HTTP service:
1. For the repo's software-prototype mode, run the stdlib server:
   - `PYTHONPATH=services/edge-ai-safety/src python3 -m nora_edge_ai_safety.http_server`
2. Health endpoint:
   - `http://127.0.0.1:4020/health`
3. Assess endpoint:
   - `http://127.0.0.1:4020/assess`
4. If you want FastAPI/OpenAPI later, keep `create_app()` from `nora_edge_ai_safety.app` as the framework-backed option.

Local Gemma runtime:
- The current laptop runtime is Ollama with `gemma4:e4b`.
- No additional Python dependency is required for the stdlib HTTP path.
- The stdlib server accepts the local-model env surface used by the API/workflow live software-prototype path.

Recommended local-model env vars:
- `NORA_LOCAL_LLM_ENABLED=true`
- `NORA_LOCAL_LLM_PROVIDER=ollama`
- `NORA_LOCAL_LLM_BASE_URL=http://127.0.0.1:11434`
- `NORA_LOCAL_LLM_MODEL=gemma4:e4b`
- `NORA_LOCAL_LLM_TIMEOUT_MS=90000`
- `NORA_LOCAL_LLM_MAX_RETRIES=0`
- `NORA_PHRASEFREE_STACK_ENABLED=true`
- `NORA_PHRASEFREE_STACK_MODE=primary`
- `NORA_PHRASEFREE_NEMO_ENABLED=true`
- `NORA_PHRASEFREE_NEMO_REQUIRED=false`
- `NORA_PHRASEFREE_REQUIRE_NEMO=false` remains supported as a legacy compatibility alias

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
   - `export NORA_PHRASEFREE_NEMO_ENABLED=true`
   - `export NORA_PHRASEFREE_NEMO_REQUIRED=false`
3. Start the existing safety server entrypoint:
   - `source .venv/bin/activate && PYTHONPATH=services/edge-ai-safety/src python -m nora_edge_ai_safety.http_server`
4. Verify the runtime mode:
   - `curl -s http://127.0.0.1:4020/health`
   - expect `activeMode` to be `phrasefree_primary`

Example enabled startup command:
- `source .venv/bin/activate && NORA_LOCAL_LLM_ENABLED=true NORA_LOCAL_LLM_PROVIDER=ollama NORA_LOCAL_LLM_BASE_URL=http://127.0.0.1:11434 NORA_LOCAL_LLM_MODEL=gemma4:e4b NORA_LOCAL_LLM_TIMEOUT_MS=90000 NORA_LOCAL_LLM_MAX_RETRIES=0 NORA_PHRASEFREE_STACK_ENABLED=true NORA_PHRASEFREE_STACK_MODE=primary NORA_PHRASEFREE_NEMO_ENABLED=true NORA_PHRASEFREE_NEMO_REQUIRED=false PYTHONPATH=services/edge-ai-safety/src python -m nora_edge_ai_safety.http_server`

Example disabled startup command:
- `NORA_LOCAL_LLM_ENABLED=false PYTHONPATH=services/edge-ai-safety/src python3 -m nora_edge_ai_safety.http_server`

Instant rollback before a demo:
- Set `NORA_LOCAL_LLM_ENABLED=false` and restart the safety server.
- If phrase-free primary mode was enabled, also set `NORA_PHRASEFREE_STACK_ENABLED=false`.
- No code change is required; the service returns to the deterministic extractor path.

Current runtime note:
- The phrase-free primary path is live when the local Ollama runtime is enabled and healthy.
- The deterministic broker remains authoritative even in phrase-free primary mode.
- `NORA_PHRASEFREE_NEMO_ENABLED` controls whether the harness attempts live NeMo orchestration when the package is installed.
- `NORA_PHRASEFREE_NEMO_REQUIRED` controls whether phrase-free startup must fail closed when NeMo is unavailable.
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

How to use the NeMo runtime:
1. Install `nemoguardrails` in the Python service environment that runs the safety server.
2. Review and tune the files under `services/edge-ai-safety/nemo/`.
3. Set `NORA_PHRASEFREE_NEMO_ENABLED=true`.
4. Leave `NORA_PHRASEFREE_NEMO_REQUIRED=false` for a safe optional rollout, or set it to `true` only if the service must fail closed when NeMo is missing.
5. Keep broker tests and blocked-content tests mandatory.

Next production hardening steps:
- Add OpenAPI docs if the FastAPI wrapper becomes part of the deployed service.
- Add pinned optional dependency profiles for NeMo and PydanticAI-backed runtimes.
- Swap fallback detectors with ONNX / ShieldGemma / Prompt Guard adapters only behind the existing fail-closed interfaces.
- Bind NeMo execution rails to real workflow actions only after those contracts are reviewed for the target environment.
- Expand multilingual and red-team fixtures as new policy categories or locales are introduced.
