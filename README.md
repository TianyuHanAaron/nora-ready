# NORA

NORA stands for Nurse Operations and Response Assistance.

This repository contains the current NORA software prototype: a bounded bedside communication system that turns patient requests into structured, safety-gated nurse workflow. NORA treats the bedside as an operational request-and-status surface, not as an open-ended bedside AI chat product.

## Product Claim

The strongest v1 claim is:

> NORA augments existing nurse-call workflows by converting vague bedside requests into structured, multilingual, safety-gated nurse tasks while preserving existing emergency escalation paths.

NORA uses AI for internal understanding, but patient-facing behavior is limited to approved request and status responses.

NORA is not:

- an AI nurse
- a diagnosis or prognosis system
- a medication or treatment recommendation system
- a replacement for certified nurse-call infrastructure
- a standalone emergency response system

Binding product constraints live in:

- `docs/product/`
- `docs/safety/`
- `docs/architecture/`

## Start Here

- New to the repo: [BEGINNER-GUIDE.md](BEGINNER-GUIDE.md)
- Contributor setup: [DEVELOPER-SETUP.md](DEVELOPER-SETUP.md)
- Repo navigation: [REPO-GUIDE.md](REPO-GUIDE.md)
- Documentation map: [docs/README.md](docs/README.md)
- Algorithm report: [NORA-ALGORITHM-REPORT.md](NORA-ALGORITHM-REPORT.md)

## Investor Context

- Investor-facing brief: `docs/commercial/investor-brief.md`

## Project Structure

- `apps/`
  User-facing web surfaces: bedside UI, nurse dashboard, admin console, and demo control.
- `services/`
  Core backend services: API, workflow, edge AI safety, bridge, and integration simulator.
- `packages/`
  Shared runtime contracts and approved bedside wording. Policy, clinical-rules, and UI package folders are reserved/documentation surfaces until shared runtime code is added there.
- `device/`
  Device runtime, watchdog, and hardware simulation code.
- `docs/`
  Product, safety, architecture, compliance, integration, device, demo, and commercial documentation.
- `evals/`
  Safety, multilingual, and red-team evaluation suites.
- `infra/`
  Docker, deployment, and environment scaffolding.
- `prompts/`
  Stable markdown notes about historical prompt-driven implementation work.

## Core Request Algorithm

The main bedside-to-nurse path is:

```txt
bedside input
  -> services/api
  -> workflow request lifecycle
  -> services/edge-ai-safety
  -> structured request + zone + approved response class
  -> persistence + audit
  -> nurse dashboard / bridge / admin surfaces
  -> approved bedside status response
```

In more detail:

1. The bedside UI captures the original patient wording and, when available, a translated English preview.
2. `services/api` accepts the device event and persists the bedside request.
3. `services/workflow` turns that request into a nurse task lifecycle and approved bedside announcement flow.
4. `services/edge-ai-safety` normalizes the input, runs phrase-free semantic analysis with the local Gemma/Ollama stack when available, and falls back conservatively when the model stack abstains or times out.
5. Safety consistency and structural security checks raise uncertainty upward instead of letting it silently become green.
6. The deterministic broker is the final authority over:
   - zone
   - response class
   - template key
   - degraded behavior
   - emergency escalation
7. Audit events, nurse tasks, and bridge outputs are written from that broker-governed result.
8. The nurse dashboard polls the live task surface and the bedside only receives approved patient-facing wording from the message catalog path.

## Safety Rules That Must Stay True

- AI is used for understanding, translation, classification, and structured extraction.
- `services/workflow` owns bedside request lifecycle state.
- `packages/message-catalog` owns approved patient-facing wording.
- the deterministic broker remains the final authority over what reaches the patient.
- emergency escalation must not depend on model completion.
- uncertainty must fail toward staff visibility, not toward casual green handling.

## Runtime Modes

- Demo-backed surfaces:
  safest path for presentations and scripted demos
- Live local stack:
  bedside + API + safety + nurse dashboard backed by local services and PostgreSQL
- Phrase-free safety path:
  local Gemma/Ollama semantic understanding with deterministic fail-safe fallback

## Version Baseline

The repo expects:

- Node 24
- `pnpm` 10
- Python 3.12

Pinned versions live in:

- `.nvmrc`
- `.node-version`
- `.python-version`
- `package.json`
- `pyproject.toml`

## Quickstart

```bash
cp .env.example .env
pnpm install
docker compose up -d postgres redis
pnpm contracts:validate
```

Then follow [BEGINNER-GUIDE.md](BEGINNER-GUIDE.md) for:

- installing and pulling Gemma 4 through Ollama
- filling `.env`
- minting the nurse dashboard operator token
- starting bedside, API, safety, and nurse dashboard in separate terminals
- killing already running local servers

## Verification Commands

Useful narrow checks:

```bash
pnpm contracts:validate
pnpm test:api
pnpm test:workflow
pnpm safety:test
```

Strong full-workspace checks:

```bash
pnpm ci:verify
```

Useful expanded checks when you want to run pieces separately:

```bash
pnpm ci:typecheck
pnpm ci:test
pnpm ci:build
pnpm software:prototype:verify
```

## Current Readiness

- Demo-backed investor path: ready
- Software prototype verification path: ready
- Live API-backed path: conditional and must be rehearsed on the actual target machine
- Pilot readiness: not yet
- Physical device readiness: not yet

Keep the distinction between software-demo readiness and pilot readiness explicit in all code, docs, and presentations.
