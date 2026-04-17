# Integration Simulator

Simulation service for hospital workflow integrations and demo evidence.

Responsibilities:

- Receive dashboard, webhook, and mock nurse-call deliveries.
- Record a timeline for demo playback and verification.
- Simulate transient or terminal delivery failures.
- Provide deterministic evidence before any real hospital channel is used.
- Validate a workflow-shaped bridge envelope including `commandType`, `requestState`, `zone`, and optional approved announcement payloads.

Useful commands:

- `pnpm --dir services/integration-sim test`
- `pnpm --dir services/integration-sim dev`

Endpoints:

- `POST /sim/dashboard`
- `POST /sim/webhook`
- `POST /sim/mock-nurse-call`
- `GET /sim/timeline`
- `POST /sim/failures`
- `POST /sim/reset`
