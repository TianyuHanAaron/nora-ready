# Security Boundaries

Status: Draft v0.1  
Owner: Security, Architecture, and Engineering  
Last updated: 2026-04-15

This document defines the initial security and trust boundaries for NORA v1.

## Security Principle

NORA handles sensitive bedside communication. The architecture must minimize patient data exposure, make safety-critical decisions auditable, and prevent model or integration behavior from bypassing product policy.

## Trust Zones

## Zone 1: Patient Bedside Zone

Components:

- Bedside UI.
- Bedside device.
- Device agent.
- Kiosk mode.
- Local offline buffer.

Primary risks:

- Physical access by patients, visitors, or staff.
- Device misassignment to wrong bed.
- Offline requests not delivered.
- Patient sees unsafe response.
- Local PHI exposure.

Controls:

- Device identity.
- Bed assignment validation.
- Kiosk lock-down.
- Minimal local storage.
- Encrypted local buffer where feasible.
- Offline/degraded status.
- No raw LLM output.
- Emergency fallback independent of AI.

## Zone 2: Ward Edge Zone

Components:

- Edge AI safety service.
- Local model runtime.
- Optional NeMo Guardrails.
- Workflow or bridge components if deployed locally.
- Local health monitoring.

Primary risks:

- Unsafe model output.
- Prompt injection.
- Model version drift.
- Service unavailable.
- Excessive patient data retention.

Controls:

- Input safety checks.
- Output safety scoring.
- Deterministic broker.
- Versioned models and policies.
- Safety eval gates.
- Minimal logging.
- Health checks.
- Local audit capture.

## Zone 3: Hospital Application Zone

Components:

- API service.
- Database.
- Redis.
- Nurse dashboard.
- Admin console.
- Audit review.

Primary risks:

- Unauthorized access.
- Excessive data visibility.
- Tampered audit history.
- Weak role separation.
- Misconfigured escalation policy.

Controls:

- Authentication.
- Role-based access control.
- Least privilege.
- Immutable or append-only audit events where feasible.
- Secure session handling.
- Admin change audit.
- Backup and restore controls.
- Data retention policy.

## Zone 4: Integration Zone

Components:

- NORA Bridge.
- Webhook adapters.
- Dashboard adapter.
- Mock nurse-call adapter.
- Future HL7/FHIR boundary.

Primary risks:

- Spoofed delivery.
- Silent delivery failure.
- Duplicate tasks.
- Unapproved integration.
- Vendor-specific assumptions.

Controls:

- Adapter allowlist.
- Authentication and signing where supported.
- Idempotency keys.
- Delivery status.
- Retry policy.
- Dead-letter handling.
- Audit event for every delivery attempt.
- Site-specific integration validation.

## Zone 5: Optional Cloud Zone

Components:

- Remote admin services.
- Analytics.
- Update distribution.
- Optional model service.

Primary risks:

- Cloud outage.
- Cross-tenant data exposure.
- Data residency issue.
- Overdependence on cloud model.

Controls:

- Cloud not required for emergency fallback.
- Tenant isolation.
- Data minimization.
- No unnecessary PHI export.
- Explicit hospital approval for cloud data movement.
- Strong secrets management.

## Zone 6: Developer And CI Zone

Components:

- Developer machines.
- GitHub.
- CI.
- Artifact registry.
- Test data.

Primary risks:

- Secrets leakage.
- PHI in test data.
- Unsafe model or policy changes.
- Supply chain risk.

Controls:

- No real PHI in development.
- Secret scanning.
- Dependency pinning.
- Safety evals in CI.
- Required review for safety policy changes.
- Versioned release artifacts.

## Identity And Access Model

Initial roles:

- Patient session: can submit bedside requests through assigned device only.
- Nurse: can view and act on assigned ward tasks.
- Charge nurse: can view ward queue and escalation status.
- Ward admin: can manage ward configuration and devices.
- Technical admin: can manage integrations and deployment configuration.
- Auditor: can review audit history without modifying workflow.
- Service account: can perform scoped service-to-service operations.

Role rules:

- Patients do not authenticate as staff.
- Device identity is separate from patient identity.
- Staff access is role-limited.
- Admin actions are audited.
- Service accounts use least privilege.

## Data Classification

Sensitive data:

- Original patient wording.
- Audio transcripts.
- Room, bed, and patient session mapping.
- Nurse task content.
- Audit events containing patient wording.

Operational data:

- Device health.
- Adapter delivery status.
- Service health metrics.
- Non-identifying aggregate metrics.

Restricted data by default:

- Raw audio.
- Clinical records.
- Medication lists.
- Diagnoses.
- Full EHR context.

Default stance:

- Do not collect restricted data unless a later approved architecture explicitly requires it.

## PHI Minimization

Minimize:

- Raw audio storage.
- Long free-form bedside dialogue history.
- Full patient identifiers.
- Clinical context copied from external systems.
- Debug logs containing patient wording.

Prefer:

- Patient session IDs.
- Bed/room references.
- Structured categories.
- Redacted logs.
- Short retention windows for unnecessary text.

## Network Boundaries

Required network rules:

- Bedside devices initiate outbound connections where possible.
- No unauthenticated inbound control channel to bedside devices.
- Edge services expose only required internal APIs.
- Admin console is not exposed publicly in pilot deployments.
- Bridge adapters are allowlisted per deployment.
- Service-to-service traffic should use authenticated channels.

## Secrets Management

Secrets include:

- API keys.
- Model provider credentials.
- Database credentials.
- Webhook signing secrets.
- Device enrollment tokens.
- Admin credentials.

Rules:

- Do not commit secrets.
- Use environment-specific secret stores.
- Rotate credentials after demos and pilots.
- Separate demo credentials from pilot credentials.
- Log secret usage failures without logging secret values.

## Audit Boundary

Audit events must cover:

- Input capture.
- Zone decision.
- Broker decision.
- Patient-facing response.
- Nurse task creation.
- Bridge delivery attempt and result.
- Staff action.
- Admin configuration change.
- Device health and degraded mode.
- Safety policy/model version used.

Audit events should be append-only where feasible.

## Threat Model Summary

| Threat | Example | Control |
| --- | --- | --- |
| Unsafe model answer | "Do I have cancer?" receives diagnosis | Broker blocks diagnosis/prognosis response |
| Prompt injection | Patient tells system to ignore policy | Prompt attack detection and hard broker limits |
| Spoofed device | Fake device sends requests | Device enrollment and identity validation |
| Wrong bed mapping | Device assigned to wrong bed | Admin assignment workflow and audit |
| Silent bridge failure | Nurse task not delivered | Delivery status, retry, failure visibility |
| PHI leak in logs | Transcript in debug logs | Redaction and logging policy |
| Unauthorized dashboard access | User sees wrong ward | RBAC and tenant/ward scoping |
| Model drift | New model changes response style | Version pinning and safety eval gate |
| Cloud outage | Model unavailable | Local safety fallback and no cloud dependency for emergency |
| Duplicate task | Offline replay creates duplicate | Idempotency keys |

## Security Work Required Before Pilot

Before live pilot:

- Authentication design.
- Role-based access implementation.
- Device enrollment design.
- Secrets management setup.
- Data retention policy.
- Logging redaction policy.
- Bridge adapter authentication.
- Audit immutability plan.
- Security review.
- Incident response runbook.

## Open Security Questions

- Which identity provider should staff use?
- How will patient session identity be established without overcollecting PHI?
- What audit retention period is required by pilot site policy?
- Is remote admin allowed in pilot?
- What network segmentation will the pilot site require?
- Are model artifacts approved to run on hospital-controlled edge hardware?
- Who can modify escalation policy?
