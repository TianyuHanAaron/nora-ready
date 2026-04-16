# Device Docs

Bedside device and embedded deployment documentation.

Implemented documents:
- `bedside-device-design.md`
- `offline-and-watchdog-behavior.md`
- `hardware-prototype-bill-of-materials.md`
- `watchdog-service-design.md`
- `device-recovery-playbook.md`

These documents should be read together with:
- `device/kiosk/README.md`
- `device/watchdog/README.md`
- `docs/architecture/commercial-system-architecture.md`
- `docs/architecture/deployment-topology.md`
- `docs/architecture/event-contracts.md`

The device should stay simple, explicit, and fail-safe:
- explicit bed mapping
- visible degraded mode
- no unnecessary PHI in operational logs
- emergency behavior independent of AI completion
