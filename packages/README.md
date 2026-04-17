# Packages

Shared libraries and product policy packages live here.

Primary owner: Architecture, Platform, and Safety Engineering

Owned packages:

- `contracts/`: event and API schemas.
- `message-catalog/`: approved bedside response classes, template keys, and locale-aware messages.
- `safety-policy/`: patient response policy and safety categories.
- `clinical-rules/`: deterministic escalation and red-flag rules.
- `ui/`: shared UI primitives.

Packages must be usable across apps, services, and tests.

Next steps:

- Keep `contracts/` as the only approved cross-service schema source.
- Implement deterministic safety policy and clinical rules here before expanding patient-facing app behavior.
- Keep `ui/` presentational and avoid putting workflow or safety decisions into shared components.
