# Documentation

Documentation in this repo is product evidence, not decoration.

## Start Here

- Beginner setup and local run guide: `../BEGINNER-GUIDE.md`
- Contributor setup: `../DEVELOPER-SETUP.md`
- Repo map: `../REPO-GUIDE.md`

## Main Areas

- `product/`
  Intended use, product boundary, users, scope, and exclusions.
- `architecture/`
  System design, deployment, contracts, data flow, and security boundaries.
- `safety/`
  Safety case, hazard analysis, bedside response policy, and evaluation plans.
- `compliance/`
  Governance, access, audit, privacy, and related compliance notes.
- `integration/`
  Bridge, retrofit strategy, and vendor boundary docs.
- `device/`
  Bedside device, watchdog, offline behavior, and hardware notes.
- `commercial/`
  A single investor-facing brief that explains the problem, product boundary, prototype proof, and near-term milestones.
- `demo/`
  Demo scripts, runbooks, scenarios, and technical talking points.

## Documentation Rules

- Every pitch claim should trace back to product, safety, architecture, or demo evidence here.
- Keep commercial wording aligned with `product/`, `safety/`, and `architecture/`.
- Keep software-demo readiness, live-stack readiness, pilot readiness, and device readiness distinct.
- Treat stale docs as defects.
- Keep one-off planning artifacts out of `docs/`; only durable product and engineering guidance should remain here.

## Architecture Lock

- AI is used for understanding and classification.
- Workflow owns bedside request state.
- The shared message catalog owns approved patient-facing wording.
- The deterministic broker is the final authority over bedside output.
