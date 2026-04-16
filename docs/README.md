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
- `commercial/`: pilot plan, buyer assumptions, business case, and objection handling.
- `demo/`: global demo script, scenarios, and technical talking points.

Every claim made in a pitch should eventually map to a document or test here.

Next steps:

- Keep repository roadmap, build sequence, and module ownership documents current as implementation expands.
- Update product, safety, and architecture evidence before making commercial or technical claims in code or demos.
- Treat stale docs as defects because they can invalidate safety review and pilot credibility.

