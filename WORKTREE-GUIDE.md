# NORA Worktree Guide

This file is the fastest way to understand where things live in the NORA repository.

Use it when you want to answer questions like:

- Where is the nurse dashboard?
- Where is the safety check code?
- Where are the architecture diagrams?
- Where are the concept images?
- Where should I look for demo or investor material?

## Start Here

If you are brand new to the repo, open these first:

1. `README.md`
2. `docs/README.md`
3. `docs/architecture/drawio/project-overview/nora-project-architecture.drawio`
4. `docs/commercial/technical-teammate-guide.md`

## Quick Worktree Map

```txt
nora/
├── README.md
├── WORKTREE-GUIDE.md
├── apps/
├── assets/
├── device/
├── docs/
├── evals/
├── infra/
├── packages/
└── services/
```

## What Each Top-Level Folder Is For

- `apps/`
  User-facing and operator-facing web applications.

- `assets/`
  Static visual assets such as concept images.

- `device/`
  Bedside runtime, watchdog, kiosk notes, and hardware simulation.

- `docs/`
  Product, architecture, safety, device, commercial, demo, and compliance documents.

- `evals/`
  Safety, red-team, and multilingual evaluation suites.

- `infra/`
  Deployment, Docker, CI, and edge-appliance infrastructure assets.

- `packages/`
  Shared contracts, message catalog, safety policy, clinical rules, and UI primitives.

- `services/`
  Main backend services such as API, workflow, safety, bridge, and integration simulator.

## If You Are Looking For...

### Main Product Overview

- `README.md`
- `docs/README.md`

### User / Operator Guide

There is no single file named `USER-GUIDE.md` right now. The closest practical guides are:

- `docs/demo/live-demo-operator-runbook.md`
- `docs/demo/demo-environment-checklist.md`
- `docs/product/bedside-experience.md`
- `docs/product/nurse-workflow.md`

### Technical Teammate Explanation

- `docs/commercial/technical-teammate-guide.md`

### Business / Marketing Teammate Explanation

- `docs/commercial/business-marketing-teammate-guide.md`

### Investor Presentation Material

- `docs/commercial/investor-presentation-guide.md`
- `docs/demo/global-demo-script.md`
- `docs/demo/judge-technical-talking-points.md`

### Physical Device Direction

- `docs/commercial/physical-device-outline.md`
- `docs/device/bedside-device-design.md`
- `docs/device/hardware-prototype-bill-of-materials.md`
- `docs/device/offline-and-watchdog-behavior.md`

### Concept Images

- `assets/concept_images/`

Current NORA concept image files include:

- `assets/concept_images/nora-bedside-device-concept.png`
- `assets/concept_images/nora-bedside-device-recording-yellow.png`
- `assets/concept_images/nora-bedside-device-emergency-red.png`
- `assets/concept_images/nora-bedside-device-closeup.png`

### Architecture Diagrams

- `docs/architecture/drawio/README.md`
- `docs/architecture/drawio/project-overview/nora-project-architecture.drawio`

Detailed architecture diagram folders:

- `docs/architecture/drawio/project-overview/`
- `docs/architecture/drawio/external-actors-environment/`
- `docs/architecture/drawio/product-surfaces-device-runtime/`
- `docs/architecture/drawio/runtime-services/`
- `docs/architecture/drawio/shared-packages/`
- `docs/architecture/drawio/data-and-infra/`
- `docs/architecture/drawio/governance-evidence-commercial/`

### Safety Documents

- `docs/safety/README.md`
- `docs/safety/safety-case.md`
- `docs/safety/patient-response-policy.md`
- `docs/safety/edge-ai-safety-harness.md`
- `docs/safety/red-team-playbook.md`
- `docs/safety/release-safety-gate.md`

### Safety Check Code

Core safety implementation:

- `services/edge-ai-safety/`
- `services/workflow/`
- `packages/message-catalog/`
- `packages/safety-policy/`
- `packages/clinical-rules/`

Safety evaluation code:

- `evals/safety-harness/`
- `evals/red-team/`
- `evals/multilingual/`

### Nurse Dashboard

- `apps/nurse-dashboard/`
- `apps/nurse-dashboard/README.md`

### Bedside UI

- `apps/bedside-ui/`
- `apps/bedside-ui/README.md`

### Admin Console

- `apps/admin-console/`
- `apps/admin-console/README.md`

### Demo Control / Demo Runner

- `apps/demo-control/`
- `apps/demo-control/README.md`
- `docs/demo/`

### Backend API

- `services/api/`
- `services/api/README.md`

### Workflow Logic

- `services/workflow/`
- `services/workflow/README.md`

### Bridge / Hospital Integration Layer

- `services/nora-bridge/`
- `docs/integration/nora-bridge.md`
- `docs/integration/retrofit-strategy.md`

### Device Runtime / Hardware-Like Behavior

- `device/nora-agent/`
- `device/watchdog/`
- `device/kiosk/`
- `device/hardware-sim/`
- `device/README.md`

### Contracts And Shared Types

- `packages/contracts/`
- `packages/message-catalog/`

### Deployment / Infra

- `infra/deployment/`
- `infra/docker/`
- `infra/ci/`
- `infra/edge-appliance/`

## Fast Reading Paths By Role

### If You Are A New Engineer

Read in this order:

1. `README.md`
2. `WORKTREE-GUIDE.md`
3. `docs/commercial/technical-teammate-guide.md`
4. `docs/architecture/drawio/project-overview/nora-project-architecture.drawio`
5. `services/README.md`
6. `apps/README.md`
7. `device/README.md`

### If You Are Business / Marketing

Read in this order:

1. `README.md`
2. `docs/commercial/business-marketing-teammate-guide.md`
3. `docs/commercial/investor-presentation-guide.md`
4. `docs/commercial/physical-device-outline.md`
5. `assets/concept_images/`

### If You Are Preparing A Demo

Read in this order:

1. `docs/demo/live-demo-operator-runbook.md`
2. `docs/demo/global-demo-script.md`
3. `docs/demo/failure-mode-demo-plan.md`
4. `docs/demo/demo-environment-checklist.md`
5. `apps/demo-control/README.md`

## Short Reality Check

The repo is currently strongest as a software prototype and investor/demo system.

The most important product boundaries to remember are:

- NORA is a bounded bedside request-and-status system.
- AI is used internally for understanding and classification.
- The patient only sees approved responses.
- The physical device direction is documented, but hardware integration is still a separate step beyond the current software prototype.
