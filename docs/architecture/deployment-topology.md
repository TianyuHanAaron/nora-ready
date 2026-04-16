# Deployment Topology

Status: Draft v0.1  
Owner: Architecture, Infrastructure, and Security  
Last updated: 2026-04-15

This document defines deployment topologies for local development, global demo, controlled pilot simulation, and future hospital pilot.

Executable Step 22 deployment assets now live in:

- `infra/deployment/demo-compose.yaml`
- `infra/deployment/pilot-staging-compose.yaml`
- `infra/deployment/ward-edge-compose.yaml`
- `docs/architecture/deployment-runbook.md`

## Deployment Principle

NORA should be edge-first for safety-critical patient interaction and hospital trust. Cloud services may support development, administration, analytics, or optional model services, but patient-facing safety behavior and emergency fallback must not depend on live cloud LLM availability.

## Topology 1: Local Development

Purpose:

- Build and test the product on developer machines.

Components:

```txt
Developer machine
  -> apps/bedside-ui
  -> apps/nurse-dashboard
  -> services/api
  -> services/workflow
  -> services/edge-ai-safety
  -> services/nora-bridge
  -> services/integration-sim
  -> PostgreSQL container
  -> Redis container
```

Expected infrastructure:

- Docker Compose.
- Local PostgreSQL.
- Local Redis.
- Local model stubs by default.
- Optional local LLM runtime only after safety harness exists.

Local development rule:

- The project must run without a live cloud LLM for basic safety and workflow tests.

## Topology 2: Global Demo

Purpose:

- Show product value, safety boundary, retrofit architecture, and fail-safe behavior in a repeatable demo.

Components:

```txt
Demo laptop or mini PC
  -> bedside UI
  -> nurse dashboard
  -> edge AI safety service with stub or local model
  -> workflow service
  -> NORA Bridge
  -> integration simulator
  -> local database
  -> demo control surface
```

Demo requirements:

- No dependency on hospital network.
- No dependency on live cloud model for safety behavior.
- Deterministic demo scenarios.
- Green, amber, red, blocked medical question, prompt injection, offline, and bridge failure cases.
- Visible audit trail.

Recommended demo hardware:

- Laptop or mini PC as local server.
- Tablet or second browser window as bedside UI.
- Second tablet or browser window as nurse dashboard.
- Optional Raspberry Pi-class hardware simulator.

## Topology 3: Controlled Ward Simulation

Purpose:

- Test with clinicians or advisors before live hospital deployment.

Components:

```txt
Local network
  -> simulated bedside devices
  -> edge appliance or server
  -> API and database
  -> nurse dashboard
  -> integration simulator
  -> audit review console
```

Simulation requirements:

- Realistic ward/bed mapping.
- Simulated device health.
- Simulated bridge failures.
- Staff feedback collection.
- Safety evals run before sessions.

## Topology 4: Hospital Pilot

Purpose:

- Limited live deployment as augmentation to existing nurse-call workflow.

Logical topology:

```txt
Bedside zone
  -> bedside device or tablet
  -> device agent

Ward edge zone
  -> edge AI safety service
  -> workflow service if deployed locally
  -> NORA Bridge if deployed locally

Hospital application zone
  -> API service
  -> PostgreSQL
  -> Redis
  -> nurse dashboard
  -> admin console
  -> audit review

Approved integration zone
  -> webhook endpoint, paging endpoint, nurse-call interface, or simulator

Optional cloud zone
  -> remote admin, analytics, update distribution, or non-safety model service
```

Hospital pilot constraints:

- Existing nurse-call remains available and independent.
- NORA is not the sole emergency path.
- Network segmentation is expected.
- Device identity and bed assignment must be controlled.
- Patient data should remain local or hospital-controlled unless explicitly approved.
- Bridge integration must be approved per site.

## Recommended Edge Appliance Role

The ward edge appliance should host:

- Edge AI safety service.
- Local model runtime or safety classifier adapters.
- NeMo Guardrails if used.
- Local bridge or workflow components if latency/offline requirements justify it.
- Health checks.
- Local logging and metrics forwarder.

The ward edge appliance should not:

- Become an unmanaged black box.
- Store unnecessary patient data.
- Replace the existing nurse-call controller.
- Require internet access for emergency fallback.

## Bedside Device Role

The bedside device should host:

- Bedside UI.
- Device agent.
- Offline buffer.
- Health reporter.
- Emergency/fallback behavior.
- Kiosk mode.
- Watchdog.

The bedside device should not host:

- Large production LLM by default.
- Primary clinical decision logic.
- Long-term patient data storage.
- Unapproved EHR integration.

## Cloud Role

Optional cloud components may support:

- Remote configuration after hospital approval.
- Fleet update distribution.
- Aggregated non-identifying analytics.
- Development and demo support.
- Model artifact distribution.

Cloud must not be required for:

- Emergency fallback.
- Red-zone staff visibility.
- Deterministic patient-response blocking.
- Local audit capture.

## Environment Matrix

| Environment | Bedside UI | Edge AI | Bridge | Database | Nurse Dashboard | Real Integration | Purpose |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Local dev | local | local/stub | local | local | local | no | development |
| Global demo | local/tablet | local/stub/local model | simulator | local | local | no | final demo |
| Ward simulation | devices/sim | local edge | simulator/test endpoint | local/server | local/server | maybe test only | clinician feedback |
| Hospital pilot | device/tablet | ward edge/server | approved adapter | hospital/server | hospital/server | approved only | live augmentation |

## Deployment Units

Initial deployment units:

- `bedside-ui` container or static app.
- `nurse-dashboard` container.
- `admin-console` container.
- `api` container.
- `workflow` container.
- `edge-ai-safety` container.
- `nora-bridge` container.
- `integration-sim` container.
- PostgreSQL.
- Redis.

Device deployment units:

- Device agent process.
- Kiosk browser process.
- Watchdog process.
- Health reporter.

## Health Checks

Required health checks:

- API health.
- Database connection.
- Redis connection.
- Edge AI safety service readiness.
- Safety policy version loaded.
- Broker readiness.
- Bridge adapter status.
- Device agent status.
- Device bed assignment status.
- Offline buffer size.

Current Step 22 runtime coverage:

- API, workflow, bridge, and integration simulator expose `/health`, `/ready`, and `/metrics`.
- Bedside UI, nurse dashboard, and admin console expose `/api/health` for synthetic deployment checks.
- The Python edge AI safety HTTP service still exposes `/health` only and remains a manual deployment step.

## Rollout Strategy

Recommended rollout:

1. Local vertical slice.
2. Demo environment.
3. Controlled simulation with clinicians.
4. Shadow-mode ward pilot.
5. Limited live augmentation pilot.
6. Wider ward rollout after measured evidence.

Shadow mode:

- NORA observes or simulates request handling without replacing existing workflows.
- Staff compare outputs to real workflow.
- Safety and usability data are collected.

Live augmentation:

- NORA creates nurse-visible tasks while existing nurse-call remains available.
- Clinical governance monitors outcomes.

## Open Deployment Decisions

- Which deployment target is first: Docker Compose on mini PC, Kubernetes, hospital VM, or managed appliance?
- Which exact hardware is used for global demo?
- Which network assumptions are acceptable for a hospital pilot?
- Does the first pilot allow remote admin access?
- Will audio be processed on device, edge appliance, or hospital server?
- What update mechanism is acceptable for device and edge services?
