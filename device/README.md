# Device

Bedside device runtime, kiosk notes, watchdog notes, and hardware simulation assets.

Subdirectories:
- `nora-agent/`: production-shaped device runtime and tests.
- `hardware-sim/`: deterministic hardware/demo simulator.
- `kiosk/`: kiosk deployment guidance for bedside UI launch and recovery.
- `watchdog/`: watchdog and supervisor design notes.

Current maintenance focus:
- make the first vertical slice physically demoable
- preserve explicit bed/device identity
- keep emergency fallback independent of AI completion
- make degraded state visible and auditable
