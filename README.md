# NORA

[English](README.md) | [中文](README.zh-CN.md)

NORA stands for Nurse Operations and Response Assistance.

This repository contains the current NORA MVP: a bed-centred care coordination system that turns patient requests, silence patterns, and device events into structured, auditable staff workflow. NORA treats the bedside as an operational request-and-status surface, not as an open-ended bedside AI chat product.

## Startup Venture Thesis

NORA is a startup venture idea for aged-care and ward environments where staff are under pressure, bedside communication is fragmented, and existing nurse-call systems often tell staff that someone called without clearly explaining what they need.

The pain point is simple and expensive:

- Residents and patients often press a button, call out, or wait silently because they need help.
- Nurses and care staff receive low-context alerts and must spend time discovering whether the need is water, toileting, mobility help, pain, confusion, translation, or something more urgent.
- Language barriers, unclear wording, and missed follow-up can turn routine care into operational noise.
- Facilities need innovation, but they cannot safely buy a vague "AI nurse" that diagnoses, recommends treatment, or replaces existing emergency infrastructure.

NORA targets that gap. It does not try to be a clinician. It tries to be the structured coordination layer between each bed and the staff workflow: what was requested, what is unresolved, what has gone quiet, what needs follow-up, and what evidence exists afterward.

A typical NORA scenario looks like this:

1. A resident presses the bedside button or says, "I need help."
2. NORA captures the original wording and turns it into a bounded operational event.
3. The event is linked to a bed, room, device, and timestamp.
4. The system checks whether the request is routine, unresolved, ambiguous, urgent, or unsafe to answer directly.
5. Staff see a clearer bed-centred task instead of only a generic call alert.
6. The resident receives only an approved status message, such as confirmation that the request was received.
7. The action, status, and staff follow-up are retained as audit evidence.

This is the reason NORA focuses on beds rather than abstract user profiles. In a real ward or aged-care home, staff coordinate around physical locations: Bed 12, Room 4, Wing B, or a resident's assigned room. Bed anchoring makes the workflow easier to understand, easier to audit, and easier to integrate with existing care operations.

## Why NORA Can Be A Startup

NORA is more than a demo chatbot because the defensible part is not a prompt. The defensible part is the operational system around beds:

- bed-centred workflow state
- bounded request categories
- approved patient-facing messages
- staff feedback and correction loops
- audit history for every request and response
- device, silence, and workflow signals tied to a real care location

That makes the venture story more credible for startup competitions and early pilot conversations. NORA offers a practical innovation story: use AI where it helps understanding, but keep the product claim focused on care coordination, auditability, privacy, and staff workflow fit.

## Target Users And Buying Logic

NORA is designed around several real stakeholders:

- Patients and residents:
  need a simple way to ask for help and confidence that the request was understood.
- Nurses and care workers:
  need to know what each bed needs before they spend time walking in blind.
- Charge nurses and care managers:
  need visibility into unresolved requests, repeated calls, silent gaps, and escalation pressure.
- Facility operators:
  need better service evidence, fewer unclear requests, and a way to review what happened after an incident or complaint.
- IT, privacy, and governance teams:
  need clear system boundaries, logs, deployment controls, and a product that does not overclaim as a clinical decision system.

The first buyer conversation should not be "buy our AI nurse." It should be:

> "NORA helps your team convert unclear bedside communication into structured operational workflow, while keeping humans in charge and preserving existing emergency channels."

That is a more credible wedge because it targets an operational pain point that care facilities already understand.

## Venture Application Narrative

For a startup competition or accelerator application, NORA can be explained through five points:

- Problem:
  bedside communication is high-volume, low-context, multilingual, and hard to audit.
- Solution:
  turn requests and absence-of-expected interaction into structured bed-centred staff tasks.
- Innovation:
  combine bounded AI understanding, edge-ready input options, deterministic output control, and audit-first workflow.
- Market wedge:
  start as an augmentation layer beside existing nurse-call and care workflows instead of replacing critical infrastructure on day one.
- Responsible AI position:
  avoid diagnosis, prognosis, treatment advice, and clinical risk prediction claims; keep AI inside a bounded operational coordination role.

The practical startup value is that NORA can begin as software, prove workflow usefulness quickly, and later expand into edge devices, facility-specific policies, integrations, and operational analytics.

## Commercial Wedge And Adoption Path

NORA's early commercial path should be incremental:

1. Demo-backed workflow:
   show the bedside request, nurse dashboard, safe response boundary, bridge simulator, and offline/degraded behavior.
2. Controlled simulation:
   test whether staff find the bed board clearer than generic call alerts.
3. Shadow-mode pilot:
   run NORA beside existing systems so staff can review outputs without relying on it as the primary call path.
4. Assisted operational pilot:
   use NORA as a secondary coordination signal while certified nurse-call and emergency processes remain primary.
5. Site-specific integration:
   connect to approved facility workflow channels only after technical, privacy, and governance review.

Early value should be measured through operational indicators such as clearer request context, faster staff understanding, fewer ambiguous follow-ups, better unresolved-task tracking, and stronger audit evidence.

## Product Claim

The strongest v1 claim is:

> NORA augments existing nurse-call workflows by converting vague bedside requests and absence-of-expected interaction into structured, bed-anchored, auditable staff tasks while preserving existing emergency escalation paths.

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

## MVP Shape

The MVP is intentionally practical:

- A bedside web surface captures requests and approved patient-facing status messages.
- A Fastify/NestJS-style TypeScript backend accepts device events and persists workflow state.
- The workflow service turns each input into a bounded request lifecycle.
- The Python edge AI safety service performs internal understanding, classification, structured extraction, and conservative fallback.
- The nurse dashboard shows bed-centred requests, unresolved work, emergency flags, and detail-mode audit context.
- The bridge and hardware simulators prove retrofit delivery, degraded mode, offline buffering, and emergency fallback behavior without claiming production hospital integration.

The MVP value is not "AI diagnosis." The value is clearer staff coordination around beds: what was requested, what is unresolved, what became urgent, what went quiet, and what evidence exists afterward.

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

## Architecture Direction

NORA has three input implementation paths and one shared backend:

- Version 1 web prototype:
  the bedside web UI uses speech, button, or silence inputs and can use cloud or mock ASR for fast workflow validation.
- Version 2A edge device:
  a bedside or wearable device can run local VAD, ASR, normalization, and bounded tagging before sending a structured event.
- Version 2B NVIDIA option:
  the same edge-device concept can use NVIDIA Canary or Parakeet for ASR and Triton/NIM for model serving.

All paths converge into the shared NORA core: event gateway, bed context resolver, operational assurance check, bed state and policy engine, action/audit store, and nurse dashboard.

## Emergency-First Dashboard Contract

The nurse dashboard is being shaped as a lean emergency-flagging surface. Its default live view should show:

- location or bed
- patient identifier
- exact patient request
- English translation when the request is not already English
- received time
- workflow status
- assigned staff
- a binary emergency flag

The default dashboard must not require users to read category, zone, or recommended AI action columns to understand whether something is emergency-flagged. Those deeper AI and policy details remain available in clinical detail mode for audit and review.

The contract field for the default flag is `emergencyFlag`. `emergencyFlagReason` and `flagSource` are detail-mode fields. Red staff-review cases such as diagnosis or medication questions may remain red internally without showing the dashboard emergency flag.

## Safety Rules That Must Stay True

- AI is used for understanding, translation, classification, and structured extraction.
- `services/workflow` owns bedside request lifecycle state.
- `packages/message-catalog` owns approved patient-facing wording.
- the deterministic broker remains the final authority over what reaches the patient.
- emergency escalation must not depend on model completion.
- uncertainty must fail toward staff visibility, not toward casual green handling.
- nurse dashboard emergency display must use explicit `emergencyFlag`, not category or zone inference.

## Runtime Modes

- Demo-backed surfaces:
  safest path for presentations and scripted demos
- Live local stack:
  bedside + API + safety + nurse dashboard backed by local services and PostgreSQL
- Phrase-free safety path:
  local Gemma/Ollama semantic understanding with deterministic fail-safe fallback

## Launch The MVP

Use the demo-backed path first when you want the fastest working experience:

```bash
pnpm install
pnpm software:prototype:verify
pnpm demo:surfaces
```

Then open:

- Bedside UI: `http://localhost:3000`
- Nurse dashboard: `http://localhost:3001`
- Admin console, when started with `pnpm demo:surfaces -- --admin`: `http://localhost:3002`

Use the live local path when you want the API, PostgreSQL, Redis, and safety service involved:

```bash
cp .env.example .env
pnpm install
pnpm infra:up
pnpm local:token:nurse
pnpm local:safety
pnpm local:api
pnpm local:bedside
pnpm local:nurse
```

Run each `pnpm local:*` server command in its own terminal. The local scripts load the shared `.env`, keep ports consistent, and make it easier to restart one surface without losing the rest of the MVP.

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
pnpm test:bedside
pnpm test:nurse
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
- Bed-centred MVP local launch path: ready for local development and demos
- Live API-backed path: conditional and must be rehearsed on the actual target machine
- Pilot readiness: not yet
- Physical device readiness: not yet

Keep the distinction between software-demo readiness and pilot readiness explicit in all code, docs, and presentations.
