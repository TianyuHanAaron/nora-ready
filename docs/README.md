# Documentation

Documentation is treated as product evidence, not decoration.

Primary owner: Shared ownership by domain leads with Architecture maintaining cross-document consistency

Owned areas:

- `product/`: intended use, product boundary, users, scope, and exclusions.
- `architecture/`: system design, deployment, contracts, data flow, and security boundaries.
- `safety/`: safety case, hazard analysis, patient response policy, and eval plans.
- `compliance/`: regulatory position, privacy, cybersecurity, and governance notes.
- `integration/`: NORA Bridge, retrofit strategy, and vendor boundaries.
- `device/`: bedside device, offline behavior, watchdog, and hardware prototype notes.
- `commercial/`: audience-specific guides for technical teammates, business/marketing teammates, and investor presentation.
- `demo/`: global demo script, scenarios, and technical talking points.

Every claim made in a pitch should eventually map to a document or test here.

Architecture lock:

- AI is used for understanding and classification.
- Workflow owns bedside request state.
- The shared message catalog owns approved patient-facing wording.
- The deterministic broker is the final authority over bedside output.

Next steps:

- Keep product, safety, and architecture evidence aligned before making commercial or technical claims in code or demos.
- Keep the software-demo versus pilot-readiness distinction explicit in all outward-facing docs.
- Treat stale docs as defects because they can invalidate safety review and pilot credibility.
