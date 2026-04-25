# Architecture Docs

System design and engineering decisions.

Current project shape:

- `apps/` contains the bedside UI, nurse dashboard, admin console, and demo control surface.
- `services/` contains the API, workflow engine, edge AI safety service, bridge, and integration simulator.
- `packages/` contains shared contracts, the message catalog, policy notes, clinical-rule notes, and the reserved UI package area.
- `device/` contains the device agent, watchdog, kiosk notes, and hardware simulator.
- `evals/` contains the safety, red-team, and multilingual evaluation suites.
- `infra/` contains local infrastructure, CI notes, deployment compose files, and edge-appliance notes.

Current runtime model:

- edge AI safety performs structured extraction and risk classification.
- workflow owns request lifecycle state.
- the message catalog owns approved bedside wording.
- the deterministic broker remains final authority.
- bridge, dashboard, admin, and device components operate on workflow state and approved announcements.

Current documents:

- `drawio/README.md`
- `drawio/system-context/`
- `drawio/runtime-and-data-flow/`
- `drawio/deployment-and-device-path/`
- `commercial-system-architecture.md`
- `data-flow.md`
- `deployment-topology.md`
- `deployment-runbook.md`
- `security-boundaries.md`
- `technical-stack.md`
- `stack-decision-record.md`
- `module-ownership.md`
- `event-contracts.md`
- `audit-event-model.md`
- `local-development-infrastructure.md`
- `observability-and-alerting.md`
- `workflow-service-and-safety-handoff.md`
- `admin-and-configuration.md`

Architecture rule:

Implementation must preserve the product boundary, safety case, and patient response policy.

Stack rule:

Implementation should follow `technical-stack.md` unless a later ADR explicitly changes it.
