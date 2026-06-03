# Skill Prompt 04: Introduce an Emergency Flag Contract

## Use this prompt when

The UI direction is approved and you need to stop making the frontend depend on the full classification taxonomy.

## Goal

Introduce a first-class top-level emergency flag contract that the nurse dashboard can rely on directly.

## Problem

Right now the frontend indirectly infers urgency from combinations of:

- category
- zone
- response class
- recommended action

That makes the UI more coupled than it should be.

## Target contract

Introduce an explicit top-level field such as:

- `emergencyFlag: true | false`

Optionally also carry:

- `emergencyFlagReason`
- `flagSource`

For a serious nurse dashboard, the recommended contract is:

- `emergencyFlag`: required boolean.
- `emergencyFlagReason`: optional short human-readable reason for detail mode.
- `flagSource`: optional enum-like value for detail mode, such as emergency button, semantic safety classification, broker override, or degraded fallback.

Default mode should only need `emergencyFlag`.
Detailed mode may show `emergencyFlagReason` and `flagSource`.

## Likely files to inspect

- `services/workflow/src/types.ts`
- `services/workflow/src/http-safety-client.ts`
- `services/workflow/src/state-machine.ts`
- `services/api/src/domain/models.ts`
- `services/api/src/graphql/schema.ts`
- `apps/nurse-dashboard/lib/dashboard-data.ts`
- `apps/nurse-dashboard/lib/dashboard-types.ts`

## Rules

- `emergencyFlag` must become the primary UI decision field
- category remains secondary metadata
- green/amber/red remain allowed internally for now
- no UI component should need the full 25-category taxonomy just to show a flag
- default nurse dashboard rows must not infer the emergency display from category, zone, recommended action, or response class
- detailed mode may still show the internal category and zone for review

## Deliverables

- new shared contract field
- GraphQL/API exposure if needed
- dashboard consumption moved to the explicit flag
- tests proving the UI can ignore category and still flag emergencies correctly
- tests proving category/zone mismatches do not suppress an explicit emergency flag

## Do not do

- do not remove existing category fields during the first pass
- do not collapse all safety logic into a binary classifier yet

## Exit criteria

The frontend can render the core emergency-first experience from a simple explicit contract instead of inferring it from a dense safety model.
