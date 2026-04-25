# Watchdog

Owner:
- Device and reliability engineering.

Purpose:
- Preserve a trustworthy bedside experience by detecting local process failure and recovering without hiding degraded state.

Implemented now:
- Standalone watchdog evaluation package, not UI-embedded logic.
- Explicit heartbeat and probe contracts for `agent`, `kiosk`, `network`, `spool`, and `disk`.
- Recovery decisions for targeted restarts, degraded-mode entry, operator alerting, and supervised reboot escalation.
- Recovery-state progression from `degraded` to `recovering` to `healthy`.
- Runnable tests covering kiosk freeze, exhausted restart budget, buffer pressure, and recovery completion.

Key files:
- `src/watchdog.ts`: watchdog evaluation logic.
- `src/types.ts`: heartbeat, probe, and action contracts.
- `src/main.ts`: CLI sample for local smoke output.
- `tests/watchdog.test.ts`: deterministic reliability scenarios.

Run:
- `pnpm --dir device/watchdog test`
- `pnpm --dir device/watchdog build`
- `pnpm --dir device/watchdog start`

Recovery ladder:
1. Detect missed heartbeat or failed local probe.
2. Attempt targeted restart of the failed component.
3. If restart threshold is exceeded, mark device degraded and keep only essential patient-safe flows active.
4. If the OS becomes unstable, rely on systemd or hardware watchdog timer for full reboot.
5. On reboot, restore buffered events and re-register device identity before returning to healthy state.

Current hardening focus:
- Add concrete heartbeat emitters from the bedside UI and `nora-agent`.
- Add systemd service units and hardware watchdog timer integration.
- Replace in-memory spool assumptions with a durable encrypted spool before pilot hardware testing.
