# Skill Prompt 03: Hide AI Details Behind a Toggle

## Use this prompt when

The lean default dashboard is in place and you need a controlled way to reveal hidden AI metadata.

## Goal

Add a toggle or settings control that reveals AI-generated detail only when requested.

## Default visible fields

These fields must remain visible even when the detail toggle is off:

- location
- patient identifier
- exact patient request
- English translation when source language is not English
- source language badge when source language is not English
- exact received time and relative age
- request status
- assigned staff/owner
- emergency flag

These are operational nursing fields, not AI detail.

## Detail-mode fields

The toggle should reveal these hidden-by-default fields:

- category
- internal urgency zone
- recommended action
- safety or escalation reason
- emergency decision source
- original language
- translation status
- translation provider/source
- translation confidence, only if the system reliably produces it
- normalized English summary
- extracted clinical signals
- model/runtime used
- latency timings, including safety latency, translation latency, and total request latency where available
- request ID / event ID
- device/session ID
- raw safety assessment JSON, ideally collapsible and not expanded by default
- broker action
- failure or degraded-mode reason
- any other structured request metadata currently shown user-facing

## Existing files to inspect

- `apps/nurse-dashboard/lib/dashboard-data.ts`
- `apps/nurse-dashboard/lib/dashboard-types.ts`
- `apps/nurse-dashboard/components/nurse-dashboard-demo.tsx`
- `services/api/src/graphql/schema.ts`

## Recommended behavior

- default state: hidden
- persistent only within current browser session unless product explicitly wants saved preference
- toggle label should be product-language, not model-language
  - preferred examples:
    - `Show AI details`
    - `Clinical detail mode`
- the toggle should not change the core row order, emergency highlighting, or request status workflow
- detailed mode should be suitable for operators, supervisors, clinical reviewers, and developers, not the default live nursing surface

## Deliverables

- UI toggle
- conditional rendering for hidden fields
- tests proving category, zone, recommended action, and safety reason are hidden by default
- tests proving detailed fields become visible when enabled
- tests proving operational fields remain visible in both modes

## Important guardrail

This step is a presentation change first.
Do not make the backend contract smaller yet unless it is clearly redundant and no longer consumed.
Do not hide location, patient, request, translation, time, status, assignment, or emergency flag behind the detail toggle.

## Exit criteria

A nurse can run the board in a lean default mode, while an operator or reviewer can still reveal the underlying AI detail when needed.
