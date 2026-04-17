# Architecture Docs

System design and engineering decisions.

Current runtime model:

- edge AI safety performs structured extraction and risk classification
- workflow owns request lifecycle state
- the message catalog owns approved bedside wording
- the deterministic broker remains final authority
- bridge, dashboard, and device components operate on workflow state and approved announcements

Current documents:

- `drawio/README.md`
- `drawio/project-overview/`
- `drawio/external-actors-environment/`
- `drawio/product-surfaces-and-device-runtime/`
- `drawio/runtime-services/`
- `drawio/shared-packages/`
- `drawio/data-and-infra/`
- `drawio/governance-evidence-and-commercial/`
- `commercial-system-architecture.md`
- `data-flow.md`
- `deployment-topology.md`
- `deployment-runbook.md`
- `security-boundaries.md`
- `technical-stack.md`
- `stack-decision-record.md`
- `repo-migration-roadmap.md`
- `build-sequence.md`
- `module-ownership.md`
- `event-contracts.md`
- `audit-event-model.md`
- `local-development-infrastructure.md`
- `observability-and-alerting.md`
- `backend-api-foundation.md`
- `backend-workflow-bootstrap.md`
- `workflow-service-and-safety-handoff.md`
- `admin-and-configuration.md`

Open follow-on documents:

- `backend-api.md`
- `audit-and-retention.md`

Architecture rule:

Implementation must preserve the product boundary, safety case, and patient response policy.

Stack rule:

Implementation should follow `technical-stack.md` unless a later ADR explicitly changes it.
