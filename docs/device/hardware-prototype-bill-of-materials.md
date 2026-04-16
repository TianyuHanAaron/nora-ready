# Hardware Prototype Bill Of Materials

Status: Draft v0.1
Owner: Device Engineering
Last updated: 2026-04-15

## Purpose

Provide a credible first-prototype hardware list for a bedside NORA demo while clearly separating prototype assumptions from later commercial hardware requirements.

## Prototype Assumptions

The first physical prototype is intended for:
- global demo use
- advisor/clinician walkthroughs
- bench testing of bedside capture, degraded mode, and emergency fallback concepts

It is not yet the final commercial hardware specification.

## Recommended First Prototype BOM

| Item | Example class | Qty | Why it is needed |
| --- | --- | --- | --- |
| Compute device | Raspberry Pi 5 (8 GB) or Intel N100 mini PC | 1 | Runs kiosk browser, `nora-agent`, simulator adapters, and local health/watchdog processes |
| Storage | 64+ GB industrial microSD or SSD | 1 | Holds OS, local spool, logs, and demo assets |
| Touch display | 10-15 inch capacitive touchscreen | 1 | Bedside UI surface with large touch targets |
| Audio input | USB microphone or small speakerphone puck | 1 | Future voice capture experiments and demo placeholder path |
| Audio output | Small amplified speaker | 1 | Approved device tones and future response playback |
| Physical routine-call button | Large USB/GPIO button | 1 | Simulate hardware bedside request input |
| Physical emergency button | Guarded or high-visibility momentary button | 1 | Demonstrate local emergency fallback independent of AI |
| Status indicator | Small USB/GPIO stack light or LED beacon | 1 | Make degraded/emergency state visible in demos |
| Network | Ethernet with PoE splitter, or reliable Wi‑Fi for demo only | 1 | Preferred reliable connectivity; PoE reduces bedside cable clutter |
| Power | PoE HAT/injector or medical-appropriate AC adapter for prototype bench use | 1 | Keeps device powered reliably |
| Enclosure/mount | Tablet/monitor stand or VESA mount | 1 | Physical stability for bedside presentation |
| Optional relay board | Isolated USB/GPIO relay module | 1 | Future placeholder for legacy nurse-call contact closure experiments |
| Optional UPS | Small inline UPS or battery HAT | 1 | Allows controlled shutdown and brief ride-through for power dips |

## Minimum Prototype Paths

Minimum viable physical prototype:
- compute device
- touchscreen
- emergency button
- routine button
- speaker or status light
- reliable power

Better demo prototype:
- all of the above plus microphone, PoE, mount, and optional relay placeholder

## Software Expected On Prototype Hardware

- Linux OS image
- Chromium or equivalent kiosk browser
- `device/nora-agent`
- local watchdog/supervisor
- optional local bedside UI bundle or browser pointed at local/demo host

## Prototype Wiring Notes

Preferred prototype wiring:
- Ethernet/PoE where possible
- dedicated USB or GPIO path for emergency button
- clearly labelled physical controls for demo operators
- avoid loose breadboard wiring for investor or clinician demos

Emergency-button design preference:
- physical path should be separate from the touchscreen-only path
- if using GPIO, debounce in hardware or software
- if using a relay placeholder, make it opt-in and electrically isolated

## What Can Wait Until Later Commercial Hardware Selection

These do not need to be finalized for the first prototype:
- exact bedside enclosure industrial design
- medical-grade display certification path
- final SBC versus x86 edge-device choice
- final microphone array or AEC stack
- long-term fleet-management hardware module
- hospital-approved mounting and infection-control accessories

## Commercial Hardware Requirements To Resolve Later

Before pilot procurement, define:
- approved mounting and cleanability requirements
- power and backup strategy per ward
- physical security/tamper approach
- network and VLAN assumptions per site
- serviceability and field replacement workflow
- expected lifecycle and spare parts plan

## Suggested Next Prototype Purchase List

1. Raspberry Pi 5 or Intel N100 mini PC.
2. 10-15 inch HDMI/USB touchscreen.
3. Large illuminated emergency button.
4. Large routine request button.
5. USB speaker and basic USB microphone.
6. PoE kit or reliable AC power supply.
7. Small status light or beacon.
8. Stable stand or VESA mount.
9. Optional isolated relay board for bench experiments.

This list is enough to validate bedside interaction, degraded-mode visibility, and emergency fallback behavior before committing to a final commercial hardware program.
