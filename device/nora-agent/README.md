# NORA Device Agent

Owner:
- Device and embedded engineering.

Purpose:
- Bedside device runtime that binds the bedside UI and physical inputs to NORA contracts.
- Maintain explicit device identity and ward/room/bed mapping.
- Buffer bedside events locally when upstream services are unavailable.
- Trigger emergency fallback immediately without waiting for AI or backend completion.

Implemented now:
- Device identity registration API.
- Text, audio-placeholder, hardware-button, and emergency-button capture.
- Offline buffering with original event and correlation IDs preserved on replay.
- Retry/replay flow through an injectable transport.
- Degraded-mode state and device health event generation.
- Manual reset hook for latched local emergency fallback after operator acknowledgement.

Key files:
- `src/agent.ts`: core agent state machine.
- `src/transports.ts`: deterministic scripted transport for tests and demos.
- `src/event-store.ts`: in-memory offline buffer store.
- `tests/device-agent.test.ts`: offline buffering, retry, degraded health, and emergency fallback checks.

Run:
- `pnpm --dir device/nora-agent test`
- `pnpm --dir device/nora-agent build`
- `pnpm --dir device/nora-agent start`

Next steps:
- Add durable on-disk spool for embedded Linux deployment.
- Add GPIO/button, audio capture, and relay adapter interfaces behind the current abstractions.
- Add signed device enrollment against `services/api` when the admin console exists.
- Add systemd unit templates and boot-time health reporting for pilot appliances.
