# Deployment And Device Path Map

This folder contains:

- `deployment-and-device-path.drawio`

## What This Map Shows

This diagram separates two things that should not be blurred together:

- the current software prototype deployment shape
- the future bedside-device and edge-appliance direction

## How To Read It

Read the current software layer first:

- web surfaces
- API
- workflow
- edge safety
- PostgreSQL and Redis

Then read the future secondary layer:

- kiosk
- nora-agent
- watchdog
- edge appliance packaging

## Main Takeaway

The repo already supports a live local software path today, but the full bedside-device runtime and deployment shape remains a next-stage direction, not current production reality.
