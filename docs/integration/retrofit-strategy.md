# Retrofit Strategy

Status: Draft v0.1
Owner: Integration Engineering
Last updated: 2026-04-15

## Strategy statement

NORA should enter a hospital as an augmentation layer, not as a nurse-call rip-and-replace project. The commercial path is adapter-based retrofit through approved workflow channels, starting with simulator-backed demos, then limited pilot integrations, then site-specific hardening.

## Why retrofit first

Hospitals already have certified and operationally embedded systems for:

- emergency call routing
- nurse-call annunciation
- staff assignment
- paging or notification middleware
- EHR documentation

NORA v1 should not disrupt those systems. Its value is the structured and safety-gated conversion of vague bedside requests into actionable workflow signals.

## Retrofit principles

1. Preserve existing emergency escalation paths.
2. Deliver only through approved channels.
3. Start with the lowest-risk useful integration.
4. Avoid direct EHR writeback in first pilots.
5. Maintain a human-reviewable audit trail for every AI-assisted delivery.
6. Keep adapter contracts stable even when site-specific payloads vary.

## Phased approach

### Phase A: Demo and pre-pilot evidence

Use:

- `services/integration-sim`
- dashboard adapter
- webhook adapter
- manual export adapter

Goal:

- prove the retrofit architecture
- prove red fallback behavior
- demonstrate auditable delivery outcomes
- show pilot feasibility without touching hospital infrastructure

### Phase B: Early pilot with approved non-EHR channel

Typical entry points:

- hospital-approved webhook endpoint
- operations middleware
- secure task inbox
- manual export to approved operator workflow

Goal:

- establish real operational handoff
- validate staff response timing
- validate queue semantics and acknowledgements
- validate alert handling for failed delivery

### Phase C: Limited nurse-call or middleware integration

Potential channels after review:

- vendor-approved REST or SOAP gateway
- hospital integration engine
- site-specific middleware used for nurse-call or paging
- interface engine translation managed by hospital IT

Goal:

- reduce manual operator steps
- improve reliability and latency
- preserve deterministic fallback if interface becomes unavailable

### Phase D: Future structured HL7/FHIR boundary

Only after architecture, security, and product decisions are approved.

Use case examples:

- read-only context retrieval
- event mirroring for operational records
- limited non-clinical documentation workflows

Not in v1:

- autonomous EHR writes
- direct clinical documentation claims
- replacing nursing documentation workflows

## Adapter selection order

Recommended sequence per site:

1. Nurse dashboard
2. Approved webhook/middleware
3. Manual export backup
4. Site-approved nurse-call integration
5. Future HL7/FHIR boundary after separate approval

## Deterministic fallback strategy

Fallback is mandatory for red-zone delivery failure.

Current bridge behavior:

- primary red delivery may retry
- if retries fail, primary result becomes `dead_letter`
- bridge creates manual export fallback
- fallback result is separately auditable

Pilot expectation:

- each site defines who monitors fallback artifacts
- runbooks define response SLA and escalation ownership
- bridge failures become operator-visible, not silent

## Technical requirements for a real pilot

- persistent idempotency storage
- durable delivery status store
- outbound authentication and certificate handling
- site-specific network routing and firewall approval
- queue and retry tuning per hospital risk tolerance
- adapter-specific payload mapping reviewed by integration owners
- synthetic monitoring and on-call ownership
- documented downtime procedure

## Commercial messaging boundary

Allowed claim:

- NORA uses an adapter-based retrofit architecture to integrate through approved hospital workflow channels during a pilot.

Disallowed claims:

- universal compatibility with all vendors
- direct replacement of certified nurse-call systems
- autonomous clinical routing without human oversight
- plug-and-play EHR writeback in v1

## Success criteria for retrofit pilot

A pilot is successful when:

- structured green, amber, and red requests reliably reach staff through approved channels
- failed deliveries are visible and auditable
- red fallback behavior is deterministic
- hospital staff do not need to replace existing emergency workflows
- site integration owners accept the boundary and support model
