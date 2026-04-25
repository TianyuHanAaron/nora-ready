# Admin Console

Pilot operator surface for NORA configuration and audit review.

## Purpose

`apps/admin-console/` is the operator-only bounded context for getting a pilot ward ready without mixing patient-facing UI, nurse workflow UI, and platform configuration in the same surface.

This app currently covers:

- hospital, ward, room, and bed configuration
- device-to-bed assignment
- policy boundary configuration within approved pilot-safe limits
- integration adapter metadata configuration without exposing secret values
- recent configuration audit review
- explicit role capability placeholders while full auth hardening is still early

## What it is not

This app is not:

- a patient-facing interface
- a nurse task workflow surface
- a full hospital IAM or enterprise admin suite
- a place to enter or reveal raw adapter credentials
- a place to tune unrestricted LLM behavior

## Current implementation

Primary files:

- `app/page.tsx` loads the admin console model
- `components/admin-console.tsx` renders the pilot setup surface
- `lib/admin-data.ts` loads GraphQL data and supports explicit demo fallback
- `app/api/admin/facility/route.ts` proxies bed and device config mutations
- `app/api/admin/integration/route.ts` proxies integration adapter mutations
- `app/api/admin/policy/route.ts` proxies policy boundary mutations

The UI currently provides:

1. Facility setup
   - organization, ward, room, and bed fields
   - device serial assignment
   - firmware version and device status
   - live table of current bed and device mappings

2. Integration boundary setup
   - adapter key, display name, type, mode, enabled state
   - endpoint URL metadata
   - secret reference only
   - notes for pilot operators

3. Policy boundary setup
   - translation enablement
   - voice input enablement
   - clarifier limit
   - integration fallback mode
   - enabled bedside locales
   - enabled response classes within the approved catalog
   - message catalog version visibility
   - response class catalog version visibility

4. Message governance review
   - approved response class catalog with required vs optional classes
   - locale-specific bedside template review
   - explicit notice that bedside output is governed, not prompt-tuned
   - simulation data that mirrors the same governed message model

5. Audit and access review
   - recent configuration changes
   - role capability table
   - live vs simulation status banner

## Runtime modes

The console supports two modes.

### Live mode

Used when server-side environment variables are present:

- `NORA_API_GRAPHQL_URL`
- `NORA_OPERATOR_BEARER_TOKEN`

In this mode the app reads the admin snapshot from `services/api` and server routes proxy configuration mutations to GraphQL.

### Demo mode

Used when:

- `NORA_ADMIN_DATA_MODE=demo`, or
- live API configuration is incomplete, or
- the GraphQL call fails

In this mode the app shows an explicit simulation fallback instead of pretending live writes succeeded.

## Security posture

- Operator surfaces remain separate from patient-facing surfaces.
- Integration secret values are never stored in frontend code.
- Only `secretRef` and derived `secretStatus` are displayed.
- GraphQL mutations are executed server-side.
- The API is responsible for role checks, organization scope checks, and audit writes.
- The console does not expose unrestricted bedside-output, model, or prompt tuning controls.
- Policy changes are bounded to approved locales, response classes, and message catalogs.

## Related backend behavior

The corresponding backend in `services/api` currently provides:

- `adminConsoleSnapshot` query
- `upsertPilotBedConfig` mutation
- `upsertIntegrationAdapter` mutation
- `updatePolicyBoundary` mutation
- role-limited access control
- message catalog snapshot materialized from the shared package
- audit event creation for each successful configuration mutation

Policy updates currently emit three audit events:

- `admin_policy_boundary_updated`
- `admin_message_catalog_boundary_updated`
- `admin_response_class_boundary_updated`

## Tests

Current smoke coverage includes:

- `tests/admin-data.test.ts` for simulation fallback and live data loading paths
- `tests/browser-boundaries.test.ts` to keep server-only workflow/API runtime out of the browser bundle

Backend mutation and audit coverage lives in:

- `services/api/tests/api.test.ts`

## Next steps

Near-term follow-on work for this bounded context:

- replace manually supplied operator bearer tokens with stronger auth
- add real user directory and role management once pilot-critical setup paths are stable
- add approval workflow for higher-impact policy changes
- improve audit filtering and export for compliance review
- add device enrollment lifecycle and revocation flow
