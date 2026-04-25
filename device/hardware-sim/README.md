# Hardware Simulator

Owner:
- Device and demo engineering.

Purpose:
- Simulate physical bedside-device behavior before GPIO, audio hardware, and real relay wiring are finalized.
- Exercise offline buffering, emergency fallback, degraded health, and recovery sequences for the global demo.

Implemented now:
- Deterministic offline-recovery scenario.
- Emergency fallback visibility independent of transport success.
- Buffered-event replay after connectivity recovery.
- Watchdog-backed kiosk freeze recovery scenario.
- Watchdog-backed agent heartbeat loss and restart-threshold escalation scenario.
- Buffer high-watermark alert scenario for repeated transport failure.
- Final health snapshot and watchdog status for demo evidence.

Key files:
- `src/simulator.ts`: scenario runner.
- `src/main.ts`: CLI entrypoint.
- `tests/hardware-sim.test.ts`: deterministic degraded-mode and recovery scenarios.

Run:
- `pnpm --dir device/hardware-sim test`
- `pnpm --dir device/hardware-sim build`
- `pnpm --dir device/hardware-sim start`
- from repo root: `pnpm sim:device`
- optional scenario: `pnpm --dir device/hardware-sim start kiosk-freeze`

Scenario focus:
- Simulate a routine request while the network is unavailable.
- Simulate an emergency-button press during the outage.
- Replay buffered events when connectivity returns.
- Show kiosk restart after heartbeat loss.
- Show agent heartbeat loss escalating from targeted restart to degraded mode.
- Show operator alerting when the offline buffer exceeds the safety threshold.

Current hardening focus:
- Add scripted power loss, microphone failure, and touchscreen freeze scenarios.
- Emit simulator output through demo-control when demo orchestration needs live simulator status.
- Add optional JSON fixtures for repeatable investor/judging demo timelines.
