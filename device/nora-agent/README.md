# NORA Device Agent

Owner:
- Device and embedded engineering.

Purpose:
- Bedside device runtime that binds the bedside UI and physical inputs to NORA contracts.
- Maintain explicit device identity and ward/room/bed mapping.
- Buffer bedside events locally when upstream services are unavailable.
- Trigger emergency fallback immediately without waiting for AI or backend completion.
- Render or play only approved bedside output resolved from shared response classes and message catalog templates.

Implemented now:
- Device identity registration API.
- Text, audio-placeholder, hardware-button, and emergency-button capture.
- Offline buffering with original event and correlation IDs preserved on replay.
- Retry/replay flow through an injectable transport.
- Degraded-mode state and device health event generation.
- Manual reset hook for latched local emergency fallback after operator acknowledgement.
- Approved patient announcement events with shared `responseClass`, `templateKey`, and LED/audio feedback hints.

Physical-device interaction model:
- Short press: begin capture or arm the bedside microphone path.
- Second short press: end capture and submit.
- Long press emergency: latch local emergency fallback immediately.

Local feedback intent:
- Request received: green acknowledgement cue.
- Degraded or offline buffering: amber degraded cue.
- Emergency fallback: red latched emergency cue and alarm path.

Key files:
- `src/agent.ts`: core agent state machine.
- `src/transports.ts`: deterministic scripted transport for tests and demos.
- `src/event-store.ts`: in-memory offline buffer store.
- `tests/device-agent.test.ts`: offline buffering, retry, degraded health, and emergency fallback checks.

Run:
- `pnpm --dir device/nora-agent test`
- `pnpm --dir device/nora-agent build`
- `pnpm --dir device/nora-agent start`

Current hardening focus:
- Add durable on-disk spool for embedded Linux deployment.
- Add GPIO/button, audio capture, and relay adapter interfaces behind the current abstractions.
- Add signed device enrollment against `services/api` and `apps/admin-console`.
- Add systemd unit templates and boot-time health reporting for pilot appliances.
