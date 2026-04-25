# Bedside UI

Patient-facing bedside surface for NORA.

What it does:

- Uses a production-shaped bedside submit path through `services/api /device/events` when live configuration is present.
- Renders only approved, broker-gated bedside messages from `@nora/message-catalog`.
- Keeps emergency behavior immediate and visible without waiting for AI completion.
- Falls back to the canonical scenario pack only as an explicit simulation mode.

Approved bedside output shape:

- `responseClass`
- `templateKey`
- `displayText`
- optional `speechText`

The surface does not invent patient-facing copy. Even degraded fallback announcements must resolve through the shared message catalog.

Patient interaction state machine:

- `idle`
- `listening`
- `submitting`
- `request_received`
- `nurse_notified`
- `confirmed`
- `staff_on_the_way`
- `in_progress`
- `request_completed`
- `emergency_escalated`
- `offline_buffered`
- `degraded_mode`

Device/runtime states surfaced in the UI:

- `online`
- `offline_buffering`
- `edge_ai_degraded`
- `bridge_degraded`
- `emergency_local_fallback`

Environment:

- `NORA_BEDSIDE_DATA_MODE=auto|live|demo`
- `NORA_API_BASE_URL=http://127.0.0.1:4000`
- `NORA_MACHINE_SHARED_TOKEN=<shared device ingest token>`
- `NORA_MACHINE_ID=bedside-ui`
- `NORA_DEVICE_ID=bedside-401a`
- `NORA_DEVICE_SERIAL_NUMBER=NORA-DEMO-401-A`
- `NORA_WARD_ID=WARD-A`
- `NORA_ROOM_ID=401`
- `NORA_BED_ID=A`
- `NORA_DEFAULT_LOCALE=en-AU` optional
- `NORA_SCHEMA_VERSION=0.1.0` optional
- `NORA_BEDSIDE_SCENARIO_PACK_PATH=/abs/path/to/global-demo-scenarios.json` optional

Commands:

- `pnpm --dir services/api dev`
- `pnpm --dir apps/bedside-ui dev`
- `pnpm --dir apps/bedside-ui build`
- `pnpm --dir apps/bedside-ui typecheck`
- `pnpm --dir apps/bedside-ui test`

Modes:

- Live mode: sends bedside input through the current API ingress path and renders the approved response.
- Auto mode: prefers live mode when configuration is present, otherwise shows explicit simulation fallback.
- Demo mode: forces the scenario-pack simulation for stage demos and no-backend environments.

Design rule:

This surface is a constrained bedside request tool, not an unrestricted bedside speaker. It records requests, plays approved status announcements, escalates visibly, and enters degraded mode honestly, but it never diagnoses or gives treatment advice.
