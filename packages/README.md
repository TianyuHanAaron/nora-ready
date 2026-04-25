# Packages

Shared libraries and product policy packages live here.

Primary owner: Architecture, Platform, and Safety Engineering

Owned packages and policy folders:

- `contracts/`: event and API schemas.
- `message-catalog/`: approved bedside response classes, template keys, and locale-aware messages.
- `safety-policy/`: policy notes for patient response and safety categories.
- `clinical-rules/`: deterministic escalation and red-flag rule notes.
- `ui/`: reserved folder for future shared UI primitives.

Packages must be usable across apps, services, and tests.

Current maintenance focus:

- Keep `contracts/` as the only approved cross-service schema source.
- Keep the message catalog as the only approved source of patient-facing wording.
- Move policy/rule code into these folders only when it is shared by multiple runtimes.
- Keep `ui/` presentational and avoid putting workflow or safety decisions into shared components.
