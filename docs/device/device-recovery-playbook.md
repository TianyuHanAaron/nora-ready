# Device Recovery Playbook

Status: Draft v0.1
Owner: Device Engineering and Operations
Last updated: 2026-04-16

## Goal

Provide a concrete operator and engineering response flow when a bedside device leaves the healthy path.

## Incident Classes

### 1. Kiosk freeze

Expected watchdog behavior:

- detect stale kiosk heartbeat
- restart kiosk only
- keep `nora-agent` and the emergency path alive
- emit a `recovering` health event

Operator action:

- confirm bedside UI returns
- verify the assignment banner still matches ward, room, and bed

### 2. Agent heartbeat loss

Expected watchdog behavior:

- first stale heartbeat: targeted agent restart if spool is healthy
- repeated stale heartbeat beyond restart budget: enter degraded mode and request supervised reboot

Operator action:

- confirm whether the emergency path still works locally
- inspect local spool status
- if reboot occurred, verify the device re-registers the same assignment after boot

### 3. Repeated transport failure and buffer pressure

Expected watchdog behavior:

- preserve local buffering
- keep emergency fallback available
- raise operator alert when the buffer high-watermark is exceeded
- avoid false reassurance about successful nurse delivery

Operator action:

- check upstream connectivity or bridge status
- decide whether to move the bed to a manual fallback workflow until connectivity recovers

### 4. Spool or disk safety failure

Expected watchdog behavior:

- stop trusting automatic replay
- enter degraded mode
- request supervised reboot or maintenance intervention

Operator action:

- treat this as a must-fix reliability issue before continuing bedside AI-assisted operation
- preserve any recoverable diagnostics without collecting unnecessary PHI

## Reset Rules

- emergency fallback must only be cleared after explicit operator acknowledgement
- a healthy-looking UI alone is not enough to clear a latched emergency incident
- post-recovery health emission should be present before returning the device to normal operation

## Manual Validation Still Required Before Device Pilot

- systemd service wiring
- real browser restart behavior
- boot-time spool restoration on the target device
- real PoE or power-failure recovery timing
- physical emergency button independence from the software path
