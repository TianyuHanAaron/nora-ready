# NORA Repo Guide

Use this file when you need the fastest route to the right folder or document.

## Start Here

If you are new to the repo, open these first:

1. `README.md`
2. `docs/BEGINNER-GUIDE.md`
3. `docs/README.md`

## Top-Level Map

```txt
nora/
├── README.md
├── DEVELOPER-SETUP.md
├── REPO-GUIDE.md
├── apps/
├── assets/
├── device/
├── docs/
├── evals/
├── infra/
├── packages/
└── services/
```

## Folder Purposes

- `apps/`
  Bedside UI, nurse dashboard, admin console, and demo control.
- `assets/`
  Static visual assets such as bedside concept images.
- `device/`
  Bedside runtime, watchdog, kiosk, and hardware simulation.
- `docs/`
  Product, safety, architecture, demo, integration, device, compliance, and commercial docs.
- `evals/`
  Safety, red-team, and multilingual evaluation suites.
- `infra/`
  Local infrastructure, CI, Docker, edge appliance, and deployment assets.
- `packages/`
  Shared contracts, message catalog, safety policy, clinical rules, and UI primitives.
- `services/`
  API, workflow, edge AI safety, bridge, and integration simulator services.

## If You Need...

### Product overview

- `README.md`
- `docs/README.md`

### Developer onboarding

- `docs/BEGINNER-GUIDE.md`
- `DEVELOPER-SETUP.md`

### Investor or commercial overview

- `docs/commercial/investor-brief.md`

### Investor or demo story

- `docs/demo/global-demo-script.md`
- `docs/demo/live-demo-operator-runbook.md`
- `docs/device/bedside-device-design.md`
- `docs/device/offline-and-watchdog-behavior.md`
- `assets/device-concept-images/`

### Architecture docs

- `docs/architecture/README.md`
- `docs/architecture/data-flow.md`
- `docs/architecture/technical-stack.md`
- `docs/architecture/deployment-topology.md`
- `docs/architecture/drawio/README.md`

### Safety docs

- `docs/safety/README.md`
- `docs/safety/safety-case.md`
- `docs/safety/patient-response-policy.md`
- `docs/safety/edge-ai-safety-harness.md`
- `docs/safety/red-team-playbook.md`

### Bedside UI

- `apps/bedside-ui/`
- `apps/bedside-ui/README.md`

### Nurse dashboard

- `apps/nurse-dashboard/`
- `apps/nurse-dashboard/README.md`
- Default mode is the lean emergency-first queue surface.
- Clinical detail mode is where category, internal zone, recommended action, safety reason, and model/runtime metadata should appear.

### Admin console

- `apps/admin-console/`
- `apps/admin-console/README.md`

### Demo control

- `apps/demo-control/`
- `apps/demo-control/README.md`
- `docs/demo/`

### API and persistence

- `services/api/`
- `services/api/README.md`

### Workflow logic

- `services/workflow/`
- `services/workflow/README.md`

### Safety runtime

- `services/edge-ai-safety/`
- `services/edge-ai-safety/README.md`

### Bridge and integrations

- `services/nora-bridge/`
- `services/integration-sim/`
- `docs/integration/`

### Contracts and approved bedside wording

- `packages/contracts/`
- `packages/message-catalog/`
- `packages/safety-policy/`
- `packages/clinical-rules/`

## Fast Reading Paths

### New engineer

1. `README.md`
2. `docs/BEGINNER-GUIDE.md`
3. `DEVELOPER-SETUP.md`
4. `services/README.md`
5. `apps/README.md`
6. `device/README.md`

### Business or marketing teammate

1. `README.md`
2. `docs/commercial/investor-brief.md`
3. `docs/demo/global-demo-script.md`
4. `docs/demo/live-demo-operator-runbook.md`

### Demo operator

1. `docs/demo/live-demo-operator-runbook.md`
2. `docs/demo/global-demo-script.md`
3. `docs/demo/failure-mode-demo-plan.md`
4. `docs/demo/demo-environment-checklist.md`
5. `apps/demo-control/README.md`

## Reality Check

The repo is strongest today as a software prototype and investor/demo system.

Keep these boundaries in mind:

- NORA is a bounded bedside request-and-status system.
- AI is used internally for understanding and classification.
- The patient only sees approved responses.
- Nurse dashboard emergency display should be driven by the explicit `emergencyFlag` contract, not by category or zone inference.
- The bedside device direction is documented, but hardware integration remains a later step.
