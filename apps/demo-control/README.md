# Demo Control

Controlled scenarios for the global final demo and investor demonstrations.

Responsibilities:

- Seed repeatable demo requests from `scenarios/global-demo-scenarios.json`.
- Trigger bridge and hardware simulator evidence without bypassing the safety harness.
- Package the required demo beats: comfort request, translation, amber symptom, red escalation, blocked medical question, retrofit bridge flow, and offline/degraded behavior.
- Provide a one-command preflight path through `pnpm demo:global` at the repo root or `pnpm --dir apps/demo-control start`.
- Provide a one-command browser launcher through `pnpm demo:surfaces` at the repo root or `pnpm --dir apps/demo-control start:surfaces`.

Files in this bounded context:

- `package.json`: CLI entry points for preflight and browser launch.
- `run-global-demo.mjs`: sequential demo package runner for contracts, safety evals, bridge demo, hardware simulator, and optional API seed.
- `start-demo-surfaces.mjs`: starts bedside UI and nurse dashboard together in forced demo mode using the canonical scenario pack.
- `scenarios/global-demo-scenarios.json`: canonical scenario pack for docs, operator rehearsal, and optional API seeding.

Useful commands:

- `pnpm demo:global`
- `pnpm demo:surfaces`
- `pnpm --dir services/nora-bridge demo`
- `pnpm --dir device/hardware-sim start`

Demo control must not bypass the safety harness in production-like flows.
