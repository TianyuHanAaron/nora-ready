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
pnpm local:safety
pnpm local:api
pnpm local:bedside
pnpm local:nurse
```

Useful local shortcuts:

```bash
pnpm local:ollama
pnpm local:token:nurse
pnpm local:token:ward-manager
```

The token shortcuts mint the token and write `NORA_OPERATOR_BEARER_TOKEN=` back into `.env`.

Equivalent `make` targets are also available:

```bash
make local-ollama
make local-safety
make local-api
make local-bedside
make local-nurse
make local-token-nurse
```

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
pnpm software:prototype:verify
```
