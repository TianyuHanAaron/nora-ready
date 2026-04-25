# Safety Policy

Policy notes for patient-facing and nurse-facing AI behavior.

Current shape:

- This folder is documentation-only.
- Runtime safety behavior currently lives in `services/edge-ai-safety/`, `services/workflow/`, and `packages/message-catalog/`.
- Promote code into this package only when policy definitions need to be shared by multiple TypeScript runtimes.

Responsibilities:

- Green, amber, red zone definitions.
- Allowed patient-facing speech acts.
- Forbidden medical advice patterns.
- Escalation requirements.
- Safe response classes.

The edge AI safety service, apps, and evals should remain aligned with these policy responsibilities.
