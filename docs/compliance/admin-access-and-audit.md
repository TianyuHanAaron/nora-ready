# Admin Access And Audit

Status: Draft v0.1
Owner: Security + Compliance + Platform
Last updated: 2026-04-16

## Purpose

This document defines the current compliance-oriented posture for NORA operator administration in the pilot phase. It focuses on attributable access, least privilege, and auditable configuration change handling for the admin console and API.

## Scope

In the current slice, this document applies to:

- `apps/admin-console/`
- admin GraphQL queries and mutations in `services/api/`
- facility configuration
- device assignment
- policy boundary updates
- message catalog governance
- response class governance
- integration adapter metadata updates
- recent configuration audit review

It does not yet define a complete enterprise identity, incident response, or retention program.

## Access Model

### Operator-only surface

The admin console is an operator surface only. It must remain separate from:

- patient bedside experiences
- nurse bedside interaction flows
- device-local kiosk controls

This separation helps enforce the product boundary that NORA is not a patient-facing AI administration tool and that staff authority remains explicit.

### Current operator roles

The current role model exposed by the API is:

- `ward_manager`
- `ops_admin`
- `integration_admin`
- `auditor`

### Current authorization behavior

Authorization is enforced in the API GraphQL resolvers and persistence layer:

- admin snapshot query is limited to ward manager, ops admin, integration admin, and auditor
- bed configuration mutation is limited to ward manager and ops admin
- policy boundary mutation is limited to ops admin
- integration adapter mutation is limited to integration admin
- organization scope mismatches are denied
- ward-scoped mutations outside the actor's ward are denied

This provides an initial least-privilege baseline even though full IAM hardening is not yet complete.

## Authentication Posture

Current implementation uses signed operator bearer tokens validated by `services/api/src/auth/identity.ts`.

Current characteristics:

- bearer token carries role, organization code, optional ward code, and actor type
- token is validated server-side by the API
- admin console GraphQL calls are made server-side using environment-provided token configuration
- frontend browser code does not need raw integration credentials to render the console

Current limitations:

- no IdP integration yet
- no MFA enforcement yet
- no session revocation workflow yet
- no approval workflow for privileged role issuance yet
- token minting is still operationally manual

Because of these gaps, this access pattern is acceptable for development and controlled pilot rehearsal only, not as the final production access design.

## Attributable Audit Requirements

Every successful admin configuration mutation must be attributable to a specific operator identity.

Current audit fields written by the API include:

- `occurredAt`
- `actorType`
- `actorId`
- `action`
- `outcome`
- `summary`
- `safetyImpact`
- `resourceType`
- `resourceId`
- structured `payload`
- `policyVersion` where relevant

Current admin mutation audit actions:

- `admin_bed_config_upserted`
- `admin_integration_adapter_upserted`
- `admin_policy_boundary_updated`
- `admin_message_catalog_boundary_updated`
- `admin_response_class_boundary_updated`

These events are displayed in the admin console as recent configuration changes for review.

## Auditability Rules

Current auditability rules:

1. No successful configuration mutation should happen without an authenticated operator actor.
2. The operator identity associated with the mutation must be included in the audit record.
3. The changed resource must be identifiable from `resourceType`, `resourceId`, and payload.
4. Changes with safety or routing impact must carry at least amber safety impact in the audit trail.
5. Secret values must not be copied into audit payloads.
6. Audit review access must remain read-only.
7. Policy changes affecting bedside output must be attributable both at the policy-boundary layer and at the governed message layer.

## Secrets And Sensitive Data

The admin console may show:

- adapter endpoint metadata
- external secret references
- device serial numbers
- ward, room, and bed assignment data
- message catalog versions
- approved response class boundaries
- approved template keys and bedside phrases for enabled locales

The admin console must not show:

- raw adapter secrets
- webhook signing secret values
- database credentials
- model provider credentials
- machine shared tokens
- operator signing secret material

Current control:

- integration adapters store `secretRef` and `secretStatus`
- no secret value is returned to the frontend mutation response or snapshot query

## Compliance-Relevant Operational Expectations

For controlled pilot use, operators should follow these expectations:

- mint privileged tokens only for named staff or test operators
- keep the admin console on a hospital-controlled or equivalent private network
- avoid using shared generic admin identities for real pilot change activity
- review recent config changes before shadow-mode or assisted runs
- rotate local demo or pilot secrets after rehearsals and before external demonstrations

## Evidence In The Repository

Implementation evidence currently lives in:

- `services/api/src/graphql/schema.ts`
- `services/api/src/db/client.ts`
- `services/api/src/auth/identity.ts`
- `services/api/tests/api.test.ts`
- `apps/admin-console/lib/admin-data.ts`
- `apps/admin-console/components/admin-console.tsx`

## Current Gaps

The following gaps remain before pilot-grade compliance confidence is strong:

- external identity provider integration is not complete
- operator token lifecycle is still manual
- audit events are durable but not yet demonstrably immutable or tamper-evident
- no formal retention policy is implemented in code yet
- no break-glass access process is defined yet
- no privileged action approval workflow exists yet
- no separation-of-duties enforcement beyond role checks exists yet
- no dedicated user directory or role provisioning UI exists yet
- no second-person approval step exists yet for message catalog or response class changes

## Minimum Acceptance For The Current Admin Boundary

The current admin boundary is acceptable when:

- admin functionality is separate from patient-facing surfaces
- critical pilot configuration paths are present
- privileged actions are role-limited
- successful mutations are attributable to a named actor id
- recent admin changes are reviewable
- secret values are kept out of frontend code and responses

## Next Compliance Hardening Steps

1. Integrate staff authentication with a real IdP.
2. Replace long-lived operator tokens with short-lived sessions.
3. Add approval or dual-control for high-impact policy changes.
4. Define retention and export behavior for admin audit records.
5. Add tamper-evidence or append-only controls for the audit store.
6. Document incident response for unauthorized admin access or misconfiguration.
