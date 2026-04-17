# NORA

NORA stands for Nurse Operations and Response Assistance.

This repository contains the current software prototype for a hospital bedside communication product. The product boundary is now locked around a bounded request-and-status model rather than an unrestricted bedside AI model.

## Commercial Product Boundary

NORA is a retrofittable bedside communication layer for hospital wards. Its v1 commercial claim is:

> NORA augments existing nurse-call workflows by converting vague bedside calls into structured, multilingual, safety-gated, actionable nurse tasks while preserving existing emergency escalation paths.

NORA uses AI to understand bedside requests, but final patient-facing behavior is limited to approved request and status responses.

NORA v1 is not:

- an AI nurse
- a diagnosis or prognosis system
- a medication or treatment recommendation system
- a replacement for certified nurse-call infrastructure
- a standalone emergency response system

Binding product and safety constraints live in:

- `docs/product/`
- `docs/safety/`
- `docs/architecture/`

## Locked Architecture

NORA now follows one bounded architecture across the repo:

- AI is used internally for speech/text understanding, multilingual normalization, structured extraction, and risk classification.
- `services/workflow` owns request lifecycle state such as `received`, `nurse_notified`, `confirmed`, and `escalated`.
- `packages/message-catalog` owns the approved patient-facing response classes, template keys, and locale-aware bedside wording.
- The deterministic broker remains the final authority over what reaches the patient.
- Bridge, dashboard, admin, and device layers operate on workflow state and approved announcements, not on freeform bedside generation.

## Repository Map

- Quick repo navigation guide: `WORKTREE-GUIDE.md`
- `apps/`: bedside UI, nurse dashboard, admin console, and demo control surfaces
- `services/`: API, workflow, edge AI safety, NORA Bridge, and integration simulator services
- `device/`: bedside runtime, kiosk, watchdog, and hardware simulation
- `packages/`: contracts, message catalog, safety policy, clinical rules, and shared UI
- `docs/`: product, safety, architecture, commercial, integration, device, compliance, and demo evidence
- `evals/`: safety, red-team, and multilingual evaluation suites
- `infra/`: local infrastructure, CI, edge appliance, and deployment assets

Every production folder should explain ownership, boundary, and next steps in its local README.

## Canonical Runtime Path

The current software prototype is designed around this path:

```txt
bedside input
  -> shared contracts
  -> edge AI safety harness
  -> structured request + zone decision
  -> workflow request-state machine
  -> deterministic broker-approved response class + template key
  -> API persistence + audit events
  -> bridge / dashboard / admin integrations
  -> approved bedside status response
```

The strongest software-only proof today is:

- bounded bedside UI, nurse dashboard, and admin console
- workflow-owned lifecycle state
- approved message catalog and response classes
- Python safety service reachable over HTTP for the software prototype path
- safety, red-team, and multilingual eval suites
- degraded and offline device simulation
- global demo and investor/demo materials

## Current Readiness

- Software prototype demo: GO
- Live API-backed software path: available, but still requires a healthy-stack rehearsal on Node 24
- Final global demo: GO for the explicit demo-backed path
- Pilot: NO-GO until live environment validation, bridge/site validation, and physical-device integration are complete

The strongest repo-level non-hardware verification remains:

```bash
pnpm software:prototype:verify
```

## Remaining Next Steps

The next work is no longer “build another feature step.” It is blocker burn-down:

1. Prove one full live API-backed rehearsal on Node 24 with PostgreSQL, operator token minting, and healthy stack checks.
2. Validate one site-specific bridge operating path for the intended pilot environment.
3. Complete physical bedside device integration, GPIO/audio/runtime hardening, and real hardware smoke tests.

## Engineering Rules

- Keep contracts, workflow state, and deterministic safety policy ahead of UI polish.
- Do not let raw LLM output become patient-facing behavior.
- Do not make emergency escalation depend on model completion.
- Keep bedside output limited to approved response classes and template keys.
- Preserve the distinction between software-demo readiness and pilot readiness.

## Environment Baseline

Version and workspace constraints are pinned in:

- `.nvmrc`
- `.node-version`
- `.python-version`
- `package.json`
- `pnpm-workspace.yaml`
- `turbo.json`
- `pyproject.toml`

Bootstrap local development:

```bash
cp .env.example .env
pnpm install
make infra-up
pnpm contracts:validate
```

Useful repo checks:

```bash
pnpm test:workflow
pnpm test:api
docker compose config
```

Current local constraint:

- The repo targets Node 24 LTS via `.nvmrc` and `.node-version`.
- The current machine is on Node 25, so `pnpm` still warns on engine checks even though the Step 24 verification commands pass.
