# Admin And Configuration

Status: Draft v0.1
Owner: Platform + Security + Product
Last updated: 2026-04-16

## Purpose

The NORA admin console is the operator-only surface for configuring pilot deployments without exposing patient-facing controls or raw secrets. It exists to support the first credible hospital pilot setup story:

- define hospital, ward, room, and bed topology
- assign registered bedside devices to beds
- define narrow policy boundaries that stay inside the approved safety case
- configure approved integration adapter metadata without exposing secret values in the frontend
- review recent configuration changes and role capability boundaries

This surface is intentionally narrow. It is not a general-purpose hospital IAM suite and it is not part of the bedside or nurse workflow surfaces.

## Scope In Step 21

The first production-shaped admin bounded context covers:

1. Facility configuration
   - organization, ward, room, and bed records
   - bedside device-to-bed assignment
   - visible device status and firmware metadata

2. Policy boundaries
   - translation enabled or disabled
   - voice input enabled or disabled
   - clarifier limit constrained to pilot-safe values
   - integration fallback mode
   - escalation mode held to nurse_visible in v1
   - enabled bedside locales constrained to supported catalog locales
   - enabled response classes constrained to the approved catalog

3. Integration adapter boundaries
   - adapter key and display metadata
   - mode: simulator, webhook, or manual_export
   - enabled state
   - endpoint URL metadata
   - external secret reference only
   - operational notes

4. Access and review scaffolding
   - role capability table for ward manager, ops admin, integration admin, and auditor
   - recent admin audit events
   - explicit live vs simulation mode banner

5. Message governance review
   - response class catalog visibility
   - locale-specific template visibility
   - message catalog version visibility
   - explicit indication that bedside output is governed, not freeform

## Non-goals

The Step 21 admin surface does not implement:

- patient-facing functionality
- raw LLM configuration in the frontend
- emergency-path changes that bypass the deterministic broker
- enterprise IAM provisioning workflows
- SSO, SCIM, LDAP sync, or delegated administration trees
- writeback of credentials or secrets into browser-visible state
- autonomous clinical policy tuning

## Architecture

### Bounded contexts

- `apps/admin-console/`
  - Next.js operator UI
  - server-side GraphQL reads for admin snapshot loading
  - server-side mutation proxy routes for facility, integration, and policy updates
  - explicit simulation fallback when live API wiring is unavailable

- `services/api/`
  - GraphQL query and mutation surface
  - operator role enforcement
  - organization and ward scope checks
  - durable persistence of facility, device, policy, integration, and audit data

### Data path

1. Operator opens admin console.
2. `apps/admin-console/lib/admin-data.ts` loads `viewerAccess`, `platformStatus`, and `adminConsoleSnapshot` from `services/api` using a bearer token held in server environment variables.
3. The console renders facility state, adapter state, policy boundaries, recent config changes, role capabilities, and the approved bedside message catalog.
4. Mutation forms post to Next.js server routes in `apps/admin-console/app/api/admin/*`.
5. Those server routes call GraphQL mutations in `services/api`.
6. `services/api` enforces role and scope boundaries, persists updates, and appends the required audit events per successful mutation.
7. Updated state is returned to the admin console without exposing secret values.

## Security Boundaries Applied

This design follows `docs/architecture/security-boundaries.md`:

- The admin console is in the hospital application zone, separate from bedside and edge zones.
- Operator roles remain separate from patient-facing surfaces.
- Least privilege is explicit through role-limited mutations.
- Admin changes are auditable.
- The console is not designed for public internet exposure in pilot mode.
- Adapter credentials remain outside frontend code and are represented only as secret references.

## Role Model In The Current Slice

Current roles surfaced through the API and UI:

- `ward_manager`
  - ward-scoped bed and device configuration
  - read audit and config state within allowed scope

- `ops_admin`
  - organization-level facility setup
  - policy boundary updates
  - read audit and config state

- `integration_admin`
  - integration adapter configuration only
  - read audit and config state

- `auditor`
  - read-only access to configuration and audit review

Current hardening already present:

- admin snapshot query requires one of the operator admin or auditor roles
- bed configuration mutation is limited to `ward_manager` or `ops_admin`
- policy boundary mutation is limited to `ops_admin`
- integration adapter mutation is limited to `integration_admin`
- organization scope mismatches are rejected
- ward-scoped operators cannot mutate other wards

## Configuration Model

### Facility setup

The admin surface supports pilot-safe topology modeling:

- organization
- ward
- room
- bed
- device serial assignment
- firmware version
- device status

This directly supports the pilot plan requirement for controlled deployment at one ward with 8 to 24 beds and reduces wrong-bed mapping risk.

### Policy boundaries

The admin console does not expose unrestricted prompt or model controls. Instead it exposes narrow, reviewable boundaries that match the current product and safety posture:

- `translationEnabled`
- `voiceInputEnabled`
- `clarifierLimit`
- `integrationFallbackMode`
- `enabledLocales`
- `enabledResponseClasses`

The API keeps `escalationMode` fixed to `nurse_visible`, rejects clarifier limits outside pilot-safe bounds, constrains locales to supported bedside locales, and constrains response classes to the shared catalog while ensuring required classes remain enabled.

### Message governance

The admin console now exposes the approved bedside message surface rather than any unrestricted bedside-output tuning controls. The operator can review:

- the shared message catalog version
- the shared response class catalog version
- which locales are enabled for the current pilot
- which response classes are enabled for the current pilot
- which template keys and bedside phrases are available for each enabled locale

This keeps patient-facing output aligned with the safety case: bedside responses remain approved request-and-status messages, not freeform bedside dialogue.

### Integration adapter configuration

The admin console stores adapter metadata only:

- adapter identity and mode
- enabled state
- destination URL metadata
- notes
- `secretRef`
- derived `secretStatus`

The frontend never stores or displays a secret value. The deployment environment is expected to resolve the referenced secret through an external secret store, environment variable, or later site-specific secret manager.

## Audit Model

Every successful configuration mutation appends an audit event with:

- correlation identifier
- occurred time
- actor type and actor id
- action name
- outcome
- safety impact
- resource type and resource id
- policy version where applicable
- structured payload describing the change

Current admin audit actions:

- `admin_bed_config_upserted`
- `admin_integration_adapter_upserted`
- `admin_policy_boundary_updated`
- `admin_message_catalog_boundary_updated`
- `admin_response_class_boundary_updated`

These events are surfaced back into the admin snapshot as recent configuration changes.

## Pilot Deployment Story

For the first pilot:

1. Platform admin mints an operator token outside the browser.
2. Admin console is deployed on the hospital-controlled network only.
3. Ops admin creates the hospital, ward, room, bed, and device mapping.
4. Integration admin configures either bridge simulator, approved webhook, or manual export fallback metadata.
5. Ops admin sets policy boundaries that stay within approved pilot limits.
6. Auditor or nursing leadership can review the recent change trail before a shadow-mode run.

This is enough to support pilot setup without overbuilding full enterprise administration.

## Current Gaps And Follow-on Work

Before live pilot operation, the following still need hardening:

- stronger identity provider integration for staff operators
- short-lived operator sessions instead of long-lived manually provided bearer tokens
- immutable or tamper-evident audit storage strategy
- dedicated device enrollment workflow and revocation lifecycle
- stronger separation between read and write permissions at the permission-claim level
- secret manager integration beyond reference-only metadata
- approval workflow for high-impact policy changes
- network access restrictions and deployment guardrails for remote admin access

## Files Implementing This Slice

- `apps/admin-console/app/page.tsx`
- `apps/admin-console/components/admin-console.tsx`
- `apps/admin-console/lib/admin-data.ts`
- `apps/admin-console/app/api/admin/facility/route.ts`
- `apps/admin-console/app/api/admin/integration/route.ts`
- `apps/admin-console/app/api/admin/policy/route.ts`
- `services/api/src/graphql/schema.ts`
- `services/api/src/db/client.ts`
- `services/api/src/auth/identity.ts`
- `services/api/src/db/schema.ts`
