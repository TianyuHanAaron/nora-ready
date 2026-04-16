# Backend API Foundation

Status: Step 9 complete  
Owner: Platform Engineering  
Last updated: 2026-04-15

## Purpose

This document defines the first production backend slice for NORA.

The backend is intentionally split into two API shapes:

- Apollo GraphQL for nurse dashboard, admin console, and operator-oriented read/write workflows.
- Fastify REST for health checks, readiness checks, metrics, device ingress, bridge ingress, and audit ingress.

This is a deliberate commercial architecture decision. GraphQL gives the operator surfaces a flexible typed API. REST keeps safety-critical ingress and operations endpoints simple, inspectable, and easy to test.

## Framework Decision

Chosen for Step 9:

- Node.js 24 LTS
- TypeScript
- Fastify
- Apollo Server
- `@as-integrations/fastify`
- Drizzle ORM
- PostgreSQL
- Zod
- Vitest

Why not GraphQL-only:

- Bedside and bridge events are operational ingress, not graph-shaped product queries.
- Health and readiness endpoints should remain tool-friendly and infra-friendly.
- Hospital integration callbacks are easier to certify and debug as explicit HTTP endpoints.

## Step 9 Deliverables

The backend foundation now includes:

- Runnable `services/api` workspace package.
- Typed environment loading.
- `/health`
- `/ready`
- `/metrics`
- `/device/events`
- `/bridge/events`
- `/audit/events`
- GraphQL endpoint on `/graphql`
- Initial PostgreSQL schema in Drizzle and SQL migration form
- Initial automated tests

## First GraphQL Surface

The first GraphQL schema is intentionally small. It exposes:

- `serviceInfo`
- `platformStatus`
- `safetyBoundaries`
- `operationalEndpoints`

This is enough to prove the transport, context model, and safety boundary exposure without prematurely designing the full nurse workflow graph.

## Initial Database Model

The initial schema covers the durable backbone of the product:

- organizations
- wards
- rooms
- beds
- devices
- patient_sessions
- bedside_requests
- zone_decisions
- patient_response_decisions
- nurse_tasks
- bridge_deliveries
- audit_events

The schema is built around the real commercial constraints:

- ward and bed mapping
- device-to-bed attachment
- durable request and routing history
- explicit green/amber/red decisions
- approved patient response records
- nurse-facing task lifecycle
- bridge idempotency
- auditable AI-assisted decisions

## Design Boundaries

Step 9 does not yet implement:

- authentication
- authorization
- dashboard business workflows
- safety broker execution
- NeMo Guardrails orchestration
- HL7/FHIR adapters
- queue workers
- offline replay
- bedside hardware protocols

That is intentional. Step 9 exists to lock the backend foundation before workflow complexity is added.

## Why This Is Commercially Safer

This foundation reduces future rework in four ways:

- It prevents us from treating device ingress like generic app traffic.
- It keeps patient-facing safety boundaries visible at the API layer.
- It gives us a durable audit-first database backbone before features multiply.
- It isolates GraphQL from device and compliance-critical ingress so the product can scale without becoming operationally fragile.

## Immediate Next Step

Step 10 should build workflow ownership on top of this foundation:

- tenant bootstrap and seed data
- operator auth boundary
- first nurse-task query model
- first bedside-request persistence path
- audit-event creation path
