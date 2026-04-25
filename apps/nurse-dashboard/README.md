# Nurse Dashboard

Structured operator workflow surface for NORA.

What it does:

- Shows red, amber, and green nurse tasks as a workflow board, not a chat inbox.
- Uses the live API path first through GraphQL when operator auth and backend health are available.
- Falls back to the canonical demo scenario pack only when demo mode is forced or live dependencies are unavailable.
- Keeps AI output labeled as AI-assisted and preserves original patient wording for operator review.

Live data flow:

- `apps/nurse-dashboard` -> `services/api` GraphQL
- Query fields: `viewerAccess`, `platformStatus`, `dashboardTasks`
- `dashboardTasks` includes task detail, audit timeline entries, and bridge delivery status

Environment:

- `NORA_DASHBOARD_DATA_MODE=auto|live|demo`
- `NORA_API_GRAPHQL_URL=http://127.0.0.1:4000/graphql`
- `NORA_OPERATOR_BEARER_TOKEN=<jwt from services/api>`
- `NORA_DASHBOARD_WARD_CODE=WARD-A` optional
- `NORA_DASHBOARD_TASK_LIMIT=24` optional
- `NORA_DASHBOARD_SCENARIO_PACK_PATH=/abs/path/to/global-demo-scenarios.json` optional

Local commands:

- `pnpm --dir services/api dev`
- `pnpm --dir services/api token:operator nurse NORA-DEMO WARD-A`
- `NORA_API_GRAPHQL_URL=http://127.0.0.1:4000/graphql NORA_OPERATOR_BEARER_TOKEN=<token> pnpm --dir apps/nurse-dashboard dev`
- `pnpm --dir apps/nurse-dashboard build`
- `pnpm --dir apps/nurse-dashboard typecheck`
- `pnpm --dir apps/nurse-dashboard test`

Modes:

- Live mode: use `NORA_DASHBOARD_DATA_MODE=live` to require the GraphQL path first.
- Auto mode: use `NORA_DASHBOARD_DATA_MODE=auto` or omit it to try live first and then fall back visibly.
- Demo mode: use `NORA_DASHBOARD_DATA_MODE=demo` to force the scenario pack for stage demos.

Design rule:

The dashboard must reduce nurse cognitive load. It should present a safety-gated, operational queue and make degraded or missing data visible instead of hiding it.
