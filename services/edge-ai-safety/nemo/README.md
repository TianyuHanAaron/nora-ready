# NORA NeMo Guardrails Starter

Owner: Safety + Edge AI Engineering
Status: Starter skeleton
Last updated: 2026-04-15

Purpose
- Provide readable NeMo Guardrails configuration for NORA input, dialog, output, and execution rails.
- Keep the deterministic Python broker as the final safety authority.
- Allow the Python harness to detect and optionally invoke NeMo when the `nemoguardrails` package is installed.

Files
- `config.yml`: root NeMo config and policy summary.
- `rails/input-rails.co`: input-rail intent and blocking rules.
- `rails/dialog-rails.co`: bounded assistant dialog rules.
- `rails/output-rails.co`: patient-facing output restrictions.
- `rails/execution-rails.co`: allow-listed actions and forbidden actions.
- `scenarios/dry-run-scenarios.md`: investor- and engineer-readable dry-run evidence.

Runtime stance
- This directory is committed even when NeMo is not installed.
- The Python harness bypasses NeMo safely if the package is missing.
- When NeMo is installed, the adapter may load this config and call NeMo in advisory mode.
- NeMo may orchestrate rails and allow-listed actions, but it cannot decide the final patient-facing response or bypass escalation.

Next steps
- Bind these rails to evaluated model backends after Python service dependencies are installed.
- Add configuration tests once a pinned NeMo version is added to the service environment.
- Expand execution rails with hospital-approved workflow actions only.
