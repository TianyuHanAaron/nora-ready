# Bedside Device Design

Status: Draft v0.1
Owner: Device Engineering and Architecture
Last updated: 2026-04-15

## Purpose

This document defines the production-shaped bedside device design for NORA's first commercial-pilot-ready vertical slice.

The bedside device is a constrained capture-and-fallback endpoint, not a clinical decision maker and not a standalone emergency system.

It exists to:
- capture bedside input from text, touch, voice-placeholder, and physical buttons
- preserve explicit device identity and ward/room/bed mapping
- forward input into the NORA safety and workflow pipeline
- remain transparent about degraded state
- trigger emergency fallback without waiting for AI completion

## Binding Constraints

This design follows:
- `docs/architecture/commercial-system-architecture.md`
- `docs/architecture/deployment-topology.md`
- `docs/architecture/event-contracts.md`
- `docs/safety/safety-case.md`
- `docs/safety/hazard-analysis.md`

Key constraints carried into the device design:
- NORA does not replace certified nurse-call infrastructure.
- Emergency behavior must not wait on an LLM, NeMo, or backend round-trip.
- Device identity and bed assignment must be explicit and operator-reviewable.
- Device logs and health events should avoid unnecessary PHI.
- Degraded or offline state must be visible, not hidden.

## Current Implementation Shape

Repository components:
- `device/nora-agent/`: TypeScript bedside device runtime
- `device/hardware-sim/`: deterministic simulation for offline/recovery and emergency fallback
- `device/kiosk/`: kiosk deployment notes
- `device/watchdog/`: watchdog design notes

The current agent intentionally avoids hardware-specific GPIO or microphone bindings. It provides stable seams for later adapters.

Implemented capabilities:
- register device identity through an explicit assignment object: device ID, ward ID, room ID, bed ID
- capture text input
- capture hardware-button input
- capture audio placeholders with transcript reference metadata
- capture emergency-button input
- emit approved patient announcement events with `responseClass`, `templateKey`, and shared message-catalog wording
- emit `DeviceHealthEvent`-aligned health payloads
- buffer unsent `BedsideInputEvent`s locally
- replay buffered events with original event IDs and correlation IDs preserved
- enter degraded mode when transport, AI connectivity, or bridge connectivity is impaired
- latch local emergency fallback until an operator reset step occurs

## Device Responsibilities

The bedside device should host:
- bedside UI runtime
- device agent
- local offline buffer/spool
- health reporter
- local emergency fallback path
- kiosk browser process
- watchdog/supervisor

The bedside device should not host by default:
- a large production LLM
- the primary safety broker
- durable longitudinal patient records
- direct EHR writeback logic

## Logical Flow

```txt
patient input
  -> bedside UI and/or hardware button
  -> device agent
  -> BedsideInputEvent validation and submission
  -> edge AI safety service
  -> workflow service
  -> NORA Bridge
  -> nurse-visible workflow
```

Emergency path:

```txt
patient emergency button
  -> local physical signal / relay placeholder / buzzer
  -> immediate device-side fallback state
  -> parallel event submission to NORA pipeline if available
```

The local emergency path is independent of AI or upstream availability.

## Button Interaction Model

Recommended production-shaped control pattern:
- short press to begin capture
- second short press to end capture and submit
- long press emergency for immediate local fallback

Recommended patient-visible feedback:
- ready/capture armed: soft white or blue LED plus ready chime
- request received: green acknowledgement cue
- degraded or offline buffering: amber degraded cue
- emergency fallback: red flash and local alarm

These cues should come from approved local feedback mappings, not from improvised free-form bedside behavior.

## Device Identity Model

Every bedside device must carry an explicit assignment tuple:
- `deviceId`
- `wardId`
- `roomId`
- `bedId`

Operational rules:
- Assignment is not inferred from hostname or IP address.
- Assignment must be visible in operator tooling and included in emitted device health and bedside input events.
- Reassignment should require an authenticated maintenance workflow in future admin tooling.
- Demo and pilot labels should be human-checkable at the bedside to reduce H-014 wrong-bed mapping risk.

Recommended future registry fields:
- hardware serial number
- device software version
- asset tag
- configured bedside UI URL
- last successful check-in
- maintenance status

## Event and Data Model

The agent aligns to the current repository contracts:
- `BedsideInputEvent`
- `DeviceHealthEvent`
- `AuditEvent` semantics for degraded mode and replay

Implementation choices:
- preserve original `eventId` and `correlationId` on offline replay
- attach `offlineSequence` when an event enters the local spool
- avoid embedding patient medical history or long free-form logs in device health events
- keep health logging focused on operational state: power, network, AI connectivity, bridge connectivity, and buffer size

## Degraded Modes

Current device-state model:
- `online`
- `offline_buffering`
- `edge_ai_degraded`
- `bridge_degraded`
- `emergency_local_fallback`

Interpretation:
- `online`: transport and configured dependencies appear healthy
- `offline_buffering`: input is being captured locally because upstream transport is unavailable
- `edge_ai_degraded`: AI/safety endpoint unavailable; fail toward nurse visibility and approved degraded responses
- `bridge_degraded`: downstream nurse workflow delivery impaired; keep status visible
- `emergency_local_fallback`: local emergency action has been triggered and remains latched until operator acknowledgement/reset

## Offline Buffer Strategy

Current code uses an in-memory store for deterministic tests and local simulation.

Commercial-pilot intent:
- replace with a durable append-only spool on local storage
- encrypt device disk where feasible
- cap buffer size and surface high-watermark alarms
- preserve FIFO replay order
- keep replay idempotent by reusing original IDs

What is buffered:
- bedside input events awaiting delivery

What is not intended for long-term local retention:
- unnecessary raw audio
- rich patient chat logs
- derived clinical interpretation

## Emergency Fallback

The device emergency button must:
- activate immediately
- not depend on AI completion
- not depend on a successful backend request
- create a visible local state change for the patient/demo operator
- still attempt to submit a corresponding event into the NORA workflow when possible

For the first prototype, the local fallback can be represented by:
- a dedicated physical input path
- a local buzzer or light stack
- a relay placeholder for future nurse-call integration
- prominent on-screen degraded/emergency state

This is augmentation, not a replacement for existing emergency infrastructure.

## Interface Boundaries For Future Hardware Adapters

Future adapter seams should remain narrow:
- button input adapter
- microphone/audio capture adapter
- speaker/output adapter
- local relay adapter for approved emergency/fallback signaling
- persistent spool adapter
- network-health probe adapter
- signed device enrollment adapter

This keeps Raspberry Pi-class prototype code replaceable when commercial hardware changes later.

## Security and Privacy Notes

Minimum device-side rules:
- use explicit configuration rather than magic auto-discovery for bed mapping
- avoid storing unnecessary PHI on disk
- keep health events operational, not clinical
- restrict maintenance access to local operators or SSH under controlled credentials
- separate demo secrets from future hospital credentials
- prepare for signed update distribution in later phases

## Prototype Deployment Shape

Likely first deployment on Raspberry Pi-class or mini PC hardware:
- Linux OS image
- `nora-agent` process under systemd
- kiosk browser process under systemd or lightweight session manager
- local spool directory on persistent storage
- watchdog process or systemd watchdog integration

## Demo Readiness

The current implementation supports a credible device-oriented demo because it can show:
- routine request buffered during outage
- emergency fallback triggered during outage without waiting for AI
- replay after recovery with original IDs preserved
- explicit final health state and bed mapping

## Gaps To Close Before Physical Prototype

1. Durable on-disk spool instead of in-memory buffering.
2. GPIO/button and relay adapters.
3. Audio capture policy and retention decision.
4. Device enrollment and signed configuration fetch.
5. systemd services and boot-time recovery scripts.
6. Operational maintenance and field-reset workflow.
