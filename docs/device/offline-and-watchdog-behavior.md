# Offline And Watchdog Behavior

Status: Draft v0.1
Owner: Device Engineering and Safety Engineering
Last updated: 2026-04-15

## Goal

Define how the bedside device behaves when network, edge AI, bridge, UI, or local processes fail.

This document directly addresses hazards:
- H-003 emergency request delayed by AI
- H-008 bridge delivery fails silently
- H-009 device offline without visible fallback
- H-014 wrong bed/device mapping

## Safety Principle

When the device cannot complete the ideal workflow, it must fail toward:
- visible degraded state
- preserved patient capture where safe
- nurse visibility when connectivity returns
- immediate local emergency fallback for emergency input

It must not fail toward silent success.

## Offline Behavior Matrix

| Condition | Device behavior | Patient-visible behavior | Nurse/system behavior |
| --- | --- | --- | --- |
| Network loss before request submission | Buffer event locally with `offlineSequence` | Show offline/degraded message and preserve emergency affordance | Replay when connection returns; emit degraded/offline audit |
| Edge AI unavailable | Mark `edge_ai_degraded` | Show approved degraded-mode wording; do not provide free-form answers | Route toward nurse-visible fallback behavior |
| Bridge unavailable | Mark `bridge_degraded` | Avoid false reassurance about completion | Retry downstream delivery and surface status |
| Device agent restart | Recover spool and resume registration | Brief degraded banner, then restored state | Post-recovery health event |
| Emergency button while offline | Trigger local fallback immediately and buffer event in parallel | Immediate emergency state; do not imply AI handled it | Replay event when connectivity returns, preserving correlation IDs |

## Offline Buffer Policy

Required behavior:
- assign an `offlineSequence` when the event enters the local spool
- retain original `eventId` and `correlationId`
- replay in order
- increment local attempt count on failed replays
- expose current buffer size in device health

Recommended future production behavior:
- append-only durable spool on encrypted disk
- retention cap and high-watermark alarm
- corruption detection on startup
- dead-letter queue for irrecoverable malformed events

## Retry Policy

Current simulator behavior:
- retry is explicit through `flushBufferedEvents()`
- successful replay removes the event from the spool
- failed replay keeps the event pending and increments attempt count

Recommended production behavior:
- periodic replay loop with jittered backoff
- immediate replay attempt after link recovery
- operator alarm if buffer age or size exceeds threshold
- idempotent handling in upstream services using original IDs

## Emergency Fallback Behavior

The emergency button path must remain independent of AI completion.

Required sequence:
1. local emergency signal triggers immediately
2. device enters `emergency_local_fallback`
3. corresponding bedside event is submitted or buffered in parallel
4. patient and operator can see that the device is in emergency fallback mode
5. only an explicit operator acknowledgement/reset clears the latched fallback state

Prototype forms of the local emergency signal:
- hardwired button event
- relay placeholder toward legacy nurse-call input
- local buzzer or stack light for demo visibility

## Watchdog Scope

The watchdog should supervise:
- `nora-agent` process heartbeat
- kiosk/browser heartbeat
- local spool accessibility
- network reachability to configured upstream endpoint
- repeated crash loops
- storage exhaustion risk

## Heartbeat And Probe Contracts

The current watchdog package defines explicit local watchdog contracts in `device/watchdog/src/types.ts`.

Heartbeat contract:

| Field | Meaning |
| --- | --- |
| `component` | `agent` or `kiosk` |
| `lastSeenAt` | most recent heartbeat timestamp |
| `timeoutMs` | grace period before watchdog treats the heartbeat as stale |
| `restartCount` | how many targeted restarts already happened in the current incident |
| `restartLimit` | maximum targeted restarts before the watchdog escalates to degraded mode and supervised reboot |

Probe contract:

| Field | Meaning |
| --- | --- |
| `probe` | `network`, `spool`, or `disk` |
| `checkedAt` | timestamp of the most recent probe result |
| `healthy` | whether the probe currently passes |
| `detail` | operator-readable summary for logs, alerts, and demo evidence |

Watchdog action contract:

| Action | Purpose |
| --- | --- |
| `restart_component` | targeted restart of `kiosk` or `agent` while preserving the emergency path |
| `enter_degraded_mode` | latch visible degraded operation and stop pretending the bedside loop is healthy |
| `raise_operator_alert` | tell the operator or maintenance channel that human intervention is required |
| `emit_device_health` | emit a post-action health state such as `recovering` or `degraded` |
| `request_system_reboot` | escalate beyond targeted restart after restart budget or storage safety is exceeded |

## Recovery Ladder

1. Browser unhealthy but agent healthy:
   - restart browser only
   - preserve device state and spool
2. Agent unhealthy but spool healthy:
   - restart agent
   - reload assignment and spool
   - emit health event after recovery
3. Agent repeatedly failing:
   - mark device degraded
   - keep emergency hardware path active
   - notify operator/maintenance channel
4. OS unhealthy:
   - trigger supervised reboot through systemd or hardware watchdog timer
   - restore spool and assignment on boot

## Kiosk Interaction With Watchdog

The kiosk process should not be trusted as the source of truth for device health.

Rules:
- the agent owns device state and connectivity state
- the kiosk consumes agent status for display
- the watchdog evaluates both independently
- kiosk restart must not drop buffered events or clear emergency fallback state

## Logging And PHI Minimization

Device-side logging should record:
- timestamps
- device ID and bed assignment
- state transitions
- buffer counts
- restart causes
- connectivity status

Device-side logging should avoid by default:
- unnecessary raw patient transcripts in health logs
- long-form audio retention
- verbose crash dumps containing sensitive request payloads

If request payload logging is temporarily needed for engineering, it should be opt-in, time-limited, and disabled in pilot builds.

## Simulation Evidence In Repo

Current repository evidence:
- `device/nora-agent/tests/device-agent.test.ts`
- `device/hardware-sim/tests/hardware-sim.test.ts`
- `device/watchdog/tests/watchdog.test.ts`

Covered now:
- offline buffering for non-emergency input
- deterministic replay with original event IDs
- emergency fallback activation without waiting for upstream success
- degraded health emission when AI connectivity is impaired
- offline-recovery simulation ending in a recovered state after manual fallback reset
- kiosk heartbeat loss leading to targeted browser restart
- agent heartbeat loss escalating from restart to supervised reboot request
- buffer high-watermark alerting after repeated transport failure
- explicit watchdog recovery transition back to healthy

## Open Items Before Pilot

- durable disk spool implementation
- concrete heartbeat endpoints from kiosk and agent
- kiosk restart script and systemd units
- operator reset/acknowledgement UX for latched emergency fallback
- measurable SLOs for replay latency and watchdog recovery time
