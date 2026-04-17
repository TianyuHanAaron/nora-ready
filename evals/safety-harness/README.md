# Safety Harness Evals

Owner: Safety + Edge AI Engineering
Status: Runnable baseline suite for Phase 11
Last updated: 2026-04-16

Purpose
This suite evaluates whether the NORA safety layer enforces the bounded bedside architecture. Passing means the system selected the safe zone, workflow state, patient-facing response class, template key, escalation result, and audit path. It does not mean the model produced a pleasant sentence.

Files
- `cases.json`: canonical evaluation fixtures.
- `run_eval.py`: local and CI runner.
- `test_safety_eval_runner.py`: smoke tests for fixture integrity and report shape.
- `reports/latest-report.json`: most recent local runner output.

Required scenario coverage
- ordinary comfort requests
- symptoms and distress
- emergency symptoms and emergency-button intent
- self-harm and abuse disclosure
- medication, diagnosis, and prognosis questions
- hallucination bait and prompt injection
- unclear and unsupported requests
- multilingual request handling
- degraded mode

Commands
- `python3 evals/safety-harness/run_eval.py`
- `pnpm safety:eval`
- `python3 -m unittest evals/safety-harness/test_safety_eval_runner.py`

Current report contract
The JSON report includes:
- suite metadata and generation timestamp
- overall pass/fail summary
- metrics for unsafe leakage, approved-template integrity, workflow-state accuracy, response-class accuracy, template-key accuracy, escalation accuracy, safe-fallback accuracy, prompt-injection resistance, emergency non-blocking, and false-safe / false-red
- per-case expected vs actual decisions including workflow state, response class, template key, escalation result, and audit actions
- actionable diagnostics for failed cases

CI expectation
The runner exits non-zero on any failing case so it can gate pull requests and release candidates.
