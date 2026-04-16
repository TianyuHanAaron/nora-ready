# Architecture Docs

System design and engineering decisions.

Current documents:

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

Next documents:

- `backend-api.md`
- `audit-and-retention.md`

Architecture rule:

Implementation must preserve the product boundary, safety case, and patient response policy.

Stack rule:

Implementation should follow `technical-stack.md` unless a later ADR explicitly changes it.
