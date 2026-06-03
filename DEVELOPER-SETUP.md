# Developer Setup

Use this file when you need the minimum contributor setup and repo rules before making changes.

If you are starting from zero, use [BEGINNER-GUIDE.md](BEGINNER-GUIDE.md) first.

## Read First

Before touching code, read these boundary docs:

- `docs/product/intended-use.md`
- `docs/product/commercial-product-boundary.md`
- `docs/product/scope-and-exclusions.md`
- `docs/safety/safety-case.md`
- `docs/safety/patient-response-policy.md`
- `docs/safety/hazard-analysis.md`
- `docs/architecture/data-flow.md`
- `docs/architecture/deployment-topology.md`
- `docs/architecture/security-boundaries.md`
- `docs/architecture/technical-stack.md`
- `docs/architecture/event-contracts.md`
- `docs/commercial/investor-brief.md` for business context, if needed

## Version Baseline

The repo expects:

- Node 24 LTS
- `pnpm` 10
- Python 3.12

See:

- `.nvmrc`
- `.node-version`
- `.python-version`
- `package.json`
- `pyproject.toml`

## Local Bootstrap

Default bootstrap:

```bash
cp .env.example .env
pnpm install
make infra-up
pnpm contracts:validate
```

If Docker is unavailable, use a local PostgreSQL instance instead:

1. point `DATABASE_URL` and `TEST_DATABASE_URL` in `.env` at that instance
2. run:

```bash
pnpm --dir services/api db:push
```

## Local Run Modes

### Demo-backed path

Safest default for presentations and quick validation:

```bash
pnpm demo:global
pnpm demo:surfaces
```

### Live-backed path

Use only after a healthy-stack rehearsal:

```bash
pnpm safety:serve
pnpm dev:api
pnpm dev:bedside
pnpm dev:nurse
```

Run each long-lived command in its own terminal after loading `.env`. Add `pnpm dev:admin` when you need the admin console.

## Repository Boundaries

Work inside these existing bounded contexts:

- `apps/`
- `services/`
- `device/`
- `packages/`
- `evals/`
- `infra/`

If you add a new production folder, add a README that states:

- owner
- purpose
- safety boundary
- next implementation step

## Guardrails

- Do not build NORA as an AI nurse.
- Do not implement diagnosis, prognosis, medication advice, or treatment recommendation.
- Do not let raw model output become patient-facing behavior.
- Do not make emergency escalation depend on model completion.
- Do not make the nurse dashboard default view depend on category, zone, or recommended-action interpretation to show emergency status; use `emergencyFlag`.
- Do not claim nurse-call replacement or universal vendor compatibility.
- Preserve human clinical authority.

## Verification Habit

Run the narrowest relevant check first:

- `pnpm contracts:validate`
- `pnpm test:workflow`
- `pnpm test:api`
- `pnpm safety:test`
- `docker compose config`

The strongest repo-wide software verification remains:

```bash
pnpm ci:verify
```

For the narrower demo/prototype readiness path, use:

```bash
pnpm software:prototype:verify
```
