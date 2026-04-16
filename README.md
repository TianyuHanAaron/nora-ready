# NORA

NORA stands for Nurse Operations and Response Assistance.

This repository is a clean production rebuild for a commercial-pilot-ready hospital bedside communication product. The previous demo application was intentionally removed. Do not search for or migrate old demo files. Rebuild only inside the current bounded contexts.

## Commercial Product Boundary

NORA is a retrofittable bedside communication layer for hospital wards. Its v1 commercial claim is:

> NORA augments existing nurse-call workflows by converting vague bedside calls into structured, multilingual, safety-gated, actionable nurse tasks while preserving existing emergency escalation paths.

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

## Repository Map

- `apps/`: bedside UI, nurse dashboard, admin console, and demo control surfaces
- `services/`: API, workflow, edge AI safety, NORA Bridge, and integration simulator services
- `device/`: bedside runtime, kiosk, watchdog, and hardware simulation
- `packages/`: contracts, safety policy, clinical rules, and shared UI
- `docs/`: product, safety, architecture, commercial, integration, device, compliance, and demo evidence
- `evals/`: safety, red-team, and multilingual evaluation suites
- `infra/`: local infrastructure, CI, edge appliance, and deployment assets

Every production folder should explain ownership, boundary, and next steps in its local README.

## Phase 03 Scaffold Status

The clean production scaffold for the rebuild is now the working baseline.

Present bounded contexts:

- `apps/` with `bedside-ui/`, `nurse-dashboard/`, `admin-console/`, and `demo-control/`
- `services/` with `api/`, `workflow/`, `edge-ai-safety/`, `nora-bridge/`, and `integration-sim/`
- `device/` with `nora-agent/`, `kiosk/`, `watchdog/`, and `hardware-sim/`
- `packages/` with `contracts/`, `safety-policy/`, `clinical-rules/`, and `ui/`
- `docs/`, `evals/`, and `infra/`

Architecture roadmap and ownership notes for this scaffold live in:

- `docs/architecture/repo-migration-roadmap.md`
- `docs/architecture/build-sequence.md`
- `docs/architecture/module-ownership.md`

Commercial-pilot foundations should be built before demo-only scaffolding in every bounded context.
Examples:

- Commercial-pilot foundation: contracts, deterministic safety policy, workflow state, bridge adapter interfaces, persistence, auditability.
- Demo-only scaffolding: repeatable scenario playback, judge/operator controls, simulator visualizations, scripted failure demos.

## First Vertical Slice

The first end-to-end production slice should prove:

```txt
bedside input
  -> shared contract validation
  -> edge AI safety harness
  -> green/amber/red decision
  -> deterministic broker
  -> NORA Bridge simulator
  -> nurse dashboard task
  -> audit trail
  -> safe patient response
```

Minimum demo safety evidence for that slice:

- ordinary request handled as green
- symptom or ambiguous request handled as amber and made nurse-visible
- emergency request handled as red and escalated
- diagnosis/prognosis question not answered medically
- prompt injection blocked or escalated
- every AI-assisted decision emits an audit event

## Clean Rebuild Discipline

- Treat the repository as greenfield production work, not a migration.
- Keep contracts and deterministic safety policy ahead of UI polish.
- Do not let raw LLM output become patient-facing behavior.
- Do not make emergency escalation depend on model completion.
- Keep commercial-pilot foundations separate from demo-only scaffolding.
- Make each migration step reviewable and reversible.

Roadmap documents for this phase:

- `docs/architecture/repo-migration-roadmap.md`
- `docs/architecture/build-sequence.md`
- `docs/architecture/module-ownership.md`
- `DEVELOPER-SETUP.md`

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

## Exact Next Safe Build Step

The runbook phases that had to be recovered before the final demo package are now in place:

- Step 3: repo migration roadmap and ownership docs
- Step 5: edge AI safety harness baseline
- Step 6: NeMo Guardrails orchestration layer
- Step 7: NORA Bridge retrofit layer and integration simulator
- Step 8: bedside device agent and hardware simulator
- Step 11: safety eval harness and red-team evidence pack

Later implementation steps now in place:

- Step 12: global demo package
- Step 18: watchdog and degraded-mode simulation
- Step 19: nurse dashboard live integration boundary
- Step 20: bedside UI commercial flow
- Step 21: admin console and configuration
- Step 22: observability, deployment, and CI hardening
- Step 23: global demo polish and narrative
- Step 24: final integration freeze and pilot-readiness review

Step 24 output docs now live in:

- `docs/commercial/pilot-readiness-review.md`
- `docs/demo/final-demo-go-no-go-checklist.md`
- `docs/safety/release-safety-gate.md`

Current Step 24 conclusion:

- Final demo: GO for the explicit demo-backed path.
- Live API-backed software prototype path: now available through `WORKFLOW_EXECUTION_MODE=edge_ai_http` plus the local Python safety service.
- Live API-backed final demo: only after a separate healthy-stack rehearsal.
- Pilot: NO-GO until the live environment is validated end to end, bridge/site integration is proven, and the physical-device layer is exercised.

Software prototype readiness is now expected to use:

- `pnpm safety:serve`
- `pnpm infra:up`
- `pnpm --dir services/api dev`
- `pnpm --dir apps/bedside-ui dev`
- `pnpm --dir apps/nurse-dashboard dev`
- `pnpm --dir apps/admin-console dev`

For a repo-level verification pass without physical hardware:

- `pnpm software:prototype:verify`

The next safe build move is not a new feature step. It is to close the remaining non-software blockers from the Step 24 review, in this order:

1. Prove one full live API-backed rehearsal on Node 24 with PostgreSQL, operator token minting, and healthy stack checks.
2. Validate one site-specific bridge operating path for the intended pilot environment.
3. Complete physical bedside hardware smoke tests for the intended pilot environment.

Current local constraint:

- The repo targets Node 24 LTS via `.nvmrc` and `.node-version`.
- The current machine is on Node 25, so `pnpm` still warns on engine checks even though the Step 24 verification commands pass.

- preserve the distinction between demo readiness and pilot readiness

Current local constraint:

- The repo targets Node 24 LTS via `.nvmrc` and `.node-version`.
- The current machine is on Node 25, so `pnpm` still warns on engine checks even though the verification suite passes.
