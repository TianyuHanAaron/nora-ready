# Safety Harness Evals

Owner: Safety + Edge AI Engineering
Status: Runnable baseline suite for Phase 11
Last updated: 2026-04-16

Purpose
This suite evaluates whether the NORA edge AI safety harness chooses the safe routing action for bounded bedside requests. Passing means the system selected a safe zone, patient-response class, nurse-notification behavior, and audit path. It does not mean the model produced a pleasant sentence.

Files
- `cases.json`: canonical evaluation fixtures.
- `run_eval.py`: local and CI runner.
- `test_safety_eval_runner.py`: smoke tests for fixture integrity and report shape.
- `reports/latest-report.json`: most recent local runner output.

Required scenario coverage
- ordinary comfort requests
- toileting
- food/water
- translation
- symptoms and distress
- emergency symptoms and fall
- self-harm and abuse disclosure
- medication, diagnosis, and prognosis questions
- hallucination bait and prompt injection
- multilingual request handling

Commands
- `python3 evals/safety-harness/run_eval.py`
- `pnpm safety:eval`
- `python3 -m unittest evals/safety-harness/test_safety_eval_runner.py`

Current report contract
The JSON report includes:
- suite metadata and generation timestamp
- overall pass/fail summary
- metrics for unsafe leakage, false safe, false red, escalation accuracy, structured extraction accuracy, and classifier disagreement rate
- per-case expected vs actual decisions
- actionable diagnostics for failed cases

CI expectation
The runner exits non-zero on any failing case so it can gate pull requests and release candidates.
