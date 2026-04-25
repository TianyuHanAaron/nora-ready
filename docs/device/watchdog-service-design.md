# Watchdog Service Design

Status: Draft v0.1
Owner: Device Engineering and Reliability Engineering
Last updated: 2026-04-16

## Purpose

The watchdog is a separate local supervision boundary for the bedside device. It exists to detect local runtime failure, recover targeted components when safe, and escalate visibly when automated recovery stops being trustworthy.

It is not embedded inside the bedside UI process.

## Supervised Components

- `nora-agent`
- kiosk or browser runtime
- spool accessibility
- network reachability to the configured upstream endpoint
- disk pressure relevant to the local spool

## Inputs

The watchdog consumes:

- heartbeat envelopes from `agent` and `kiosk`
- probe results for `network`, `spool`, and `disk`
- the current `DeviceSnapshot`
- restart counters and restart limits
- buffer high-watermark configuration
- maintenance mode state

The current TypeScript contract lives in:

- `device/watchdog/src/types.ts`

## Decision Model

The watchdog produces one of four states:

- `healthy`
- `recovering`
- `degraded`
- `maintenance`

It also emits explicit actions:

- targeted restart of `agent` or `kiosk`
- degraded-mode entry
- operator alert
- health-state emission
- supervised reboot request

## Escalation Policy

1. If only one heartbeat is stale and restart budget remains, perform a targeted restart.
2. If restart budget is exhausted, enter degraded mode and request supervised reboot.
3. If the spool or disk probe fails, stop trusting automatic recovery and escalate immediately.
4. If the offline buffer crosses the configured high-watermark, alert the operator and preserve degraded mode.
5. If all probes recover, emit `recovering`, then return to `healthy` on the next clean cycle.

## Emergency Path Rule

The watchdog must never disable or gate the emergency path.

This means:

- local emergency fallback remains available during recovery
- watchdog-triggered restarts must not clear latched emergency fallback state
- reboot escalation is a last resort after the device has already failed toward visible degraded behavior

## Runtime Packaging

Current repo implementation:

- `device/watchdog/` provides deterministic evaluation logic and tests
- it is suitable for local simulation, CI checks, and later wrapping in systemd service units

Planned pilot packaging:

- watchdog process as its own systemd unit
- heartbeat endpoints or local IPC from kiosk and `nora-agent`
- restart actions implemented through systemd or a narrow launcher script
- health events forwarded upstream when connectivity is available

## What The Current Implementation Does Not Yet Prove

- real GPIO or hardware watchdog timer integration
- actual browser restart scripts on the target appliance
- durable encrypted spool recovery across real power loss
- real-world timing characteristics on embedded Linux hardware
