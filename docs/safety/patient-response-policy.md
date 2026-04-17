# Patient Response Policy

Status: Draft v0.1
Owner: Safety, Product, and Clinical Governance
Last updated: 2026-04-15

This file remains as the compatibility entrypoint referenced by earlier architecture and safety documents.

Canonical policy
- `docs/safety/nora-patient-response-policy.md`

Summary
- No raw LLM output may be shown or spoken to a patient.
- Final patient-facing behavior must stay inside approved request and status messages.
- The deterministic broker is the final authority over every bedside announcement.
- Green responses stay operational and non-clinical.
- Amber responses remain nurse-visible and default to notification or status messaging rather than extended bedside dialogue.
- Red responses must not answer diagnosis, prognosis, treatment, or medication questions and must notify or escalate to staff.
- Prompt injection must be blocked or escalated.
- Every bedside announcement requires an audit event.

Use the canonical file above for implementation, review, and future revisions.
