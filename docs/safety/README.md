# Safety Docs

Safety evidence and AI behavior boundaries.

Safety lock:

- No raw model output reaches the patient.
- Workflow state and policy constrain every bedside announcement.
- Response classes and template keys must resolve through the shared message catalog.
- The deterministic broker is the final authority over bedside output.

Current documents:

- `safety-case.md`
- `patient-response-policy.md`
- `hazard-analysis.md`
- `edge-ai-safety-harness.md`
- `nemo-guardrails-design.md`
- `safety-evaluation-plan.md`
- `nora-patient-response-policy.md`
- `safety-case-claims.md`
- `evaluation-metrics.md`
- `red-team-playbook.md`
- `safety-evaluation-report-format.md`
- `release-safety-gate.md`

Next documents:

- degraded-mode safety eval expansion
- multilingual amber/red safety expansion
- continuous monitoring and drift review procedure

No patient-facing AI feature should be built without a corresponding safety policy and eval case.
