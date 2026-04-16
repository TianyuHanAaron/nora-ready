# Developer Setup

NORA is being rebuilt as a clean production repository.

Do not assume any deleted demo application still exists. Build only inside the current bounded contexts and use the product, safety, architecture, and contract documents already committed in this repository as binding constraints.

## Before You Change Code

Read these documents first:

- `docs/product/intended-use.md`
- `docs/product/commercial-product-boundary.md`
- `docs/product/users-and-buyers.md`
- `docs/product/scope-and-exclusions.md`
- `docs/safety/safety-case.md`
- `docs/safety/patient-response-policy.md`
- `docs/safety/hazard-analysis.md`
- `docs/architecture/commercial-system-architecture.md`
- `docs/architecture/data-flow.md`
- `docs/architecture/deployment-topology.md`
- `docs/architecture/security-boundaries.md`
- `docs/architecture/technical-stack.md`
- `docs/architecture/stack-decision-record.md`
- `docs/architecture/event-contracts.md`
- `docs/architecture/audit-event-model.md`

## Environment Baseline

Version constraints are pinned in:

- `.nvmrc`
- `.node-version`
- `.python-version`
- `package.json`
- `pyproject.toml`

Recommended bootstrap:

```bash
cp .env.example .env
pnpm install
make infra-up
pnpm contracts:validate
```

## Repository Shape

Work inside the existing bounded contexts:

- `apps/` for bedside, nurse, admin, and demo web applications
- `services/` for API, workflow, edge AI safety, bridge, and simulator services
- `device/` for bedside runtime, kiosk, watchdog, and hardware simulation
- `packages/` for contracts, safety policy, clinical rules, and UI primitives
- `evals/` for safety, red-team, and multilingual validation suites
- `infra/` for local infrastructure, CI, and deployment assets

If you create a new production folder, add a README that states:
- owner
- purpose
- safety boundary
- next implementation step

This repository preserves git history from earlier work, but implementation must proceed only from the current clean production scaffold. Historical deleted paths are not migration targets.

## Guardrails

- Do not build NORA as an AI nurse.
- Do not implement diagnosis, prognosis, medication advice, or treatment recommendation.
- Do not allow raw LLM output to become patient-facing behavior.
- Do not make emergency escalation depend on LLM completion.
- Do not claim nurse-call replacement or universal vendor compatibility.
- Preserve human clinical authority.

## Preferred Build Order

1. contracts and examples
2. deterministic safety policy and clinical rules
3. edge AI safety boundary
4. workflow orchestration
5. API and persistence
6. bridge and integration simulator
7. bedside and nurse-facing applications
8. device runtime and demo-control hardening

## Minimum Verification Habit

After each change, run the narrowest relevant verification first, then any shared repo checks:

- `pnpm contracts:validate` when event shapes change
- `pnpm test:workflow` when workflow behavior changes
- `pnpm test:api` when API persistence or ingestion changes
- `pytest` under `services/edge-ai-safety` when safety logic changes
- `docker compose config` when infrastructure changes

## Exact Next Safe Build Step

The next safe implementation step is to keep the contract layer stable and proceed with deterministic safety-policy and clinical-rules refinement before expanding patient-facing or demo-heavy application work.
