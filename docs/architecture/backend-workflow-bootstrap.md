# Backend Workflow Bootstrap

Status: Step 10 complete  
Owner: Platform Engineering  
Last updated: 2026-04-15

## Purpose

Step 10 turns the API from a transport shell into a conservative operational workflow.

This step does not pretend the full AI workflow is finished. Instead, it implements the minimum safe commercial path:

- authenticated operator access
- authenticated machine ingress
- durable bedside request storage
- fallback routing into nurse tasks
- audit event creation
- demo tenant bootstrap

That gives the product a real backend loop even before the dedicated workflow and edge AI services are built.

## Auth Boundary

Two different auth modes now exist:

- Operator auth: JWT bearer tokens for GraphQL dashboard access.
- Machine auth: shared ingress token for bedside device, bridge, and audit endpoints.

This is not the final hospital IAM story. The production target is still enterprise SSO plus stronger machine identity such as mTLS or signed device credentials. But this step introduces a real boundary instead of leaving the API open.

## Conservative Routing Mode

Step 10 intentionally uses a deterministic fallback path.

Rules:

- Emergency button or explicit emergency intent becomes `red`.
- All other bedside requests become `amber`.
- No raw model output is shown to the patient.
- The patient receives a simple approved acknowledgement.
- A nurse task is created for manual review.
- Audit events are written for capture, routing, and task creation.

This is commercially important because it proves that NORA can still operate safely before the advanced AI workflow is switched on.

## Seed And Bootstrap

The API can now seed a demo tenant:

- organization: `NORA-DEMO`
- ward: `WARD-A`
- room: `401`
- bed: `A`
- device: `NORA-DEMO-401-A`

The seed also creates one sample bedside request and one nurse task so the dashboard query model has meaningful data immediately.

## What Step 10 Enables

After this step, the repo has a real backend story:

- a seeded device can send a bedside request
- the API persists the request
- the API creates a conservative routing decision
- the API creates a nurse task
- the API writes audit records
- an authenticated operator can query the task list

That is the first commercially credible workflow loop in the rebuild.

## What Still Comes Later

Step 10 still does not implement:

- clinical or multilingual AI interpretation
- structured extraction from the safety service
- NeMo orchestration
- nurse task assignment logic
- bridge delivery retries
- EHR adapters
- production SSO

Those are separate layers. This step exists to ensure the product stays safe and operational while those layers are added later.
