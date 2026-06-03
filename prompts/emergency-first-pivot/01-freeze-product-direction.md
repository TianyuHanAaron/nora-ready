# Skill Prompt 01: Freeze Product Direction

## Use this prompt when

You need to convert the current broad safety-classification product into an emergency-first bedside operations product before major implementation starts.

## Goal

Write and get approval for the product rules that govern the emergency-first pivot.

## Current reality

The codebase currently exposes:

- request categories
- zone levels (`green`, `amber`, `red`)
- recommended actions
- safety reasons
- detailed task summaries

Those concepts exist across:

- `apps/nurse-dashboard/lib/dashboard-data.ts`
- `apps/nurse-dashboard/components/nurse-dashboard-demo.tsx`
- `services/workflow/src/http-safety-client.ts`
- `services/api/src/graphql/schema.ts`
- `services/api/src/domain/models.ts`

## What to decide

Produce a short approved design note that answers these questions explicitly:

1. Is the nurse dashboard now primarily an emergency flagging surface?
2. Should non-emergency requests still appear in the feed?
3. If non-emergency requests appear, should they be visually quiet and unflagged?
4. Are categories hidden by default?
5. Are recommended actions hidden by default?
6. Who can reveal those hidden details?
7. Is bedside speed now more important than deep classification completeness?
8. Is emergency detection the only first-class real-time output?

## Required product rules

The written decision note should include these rules unless product owners reject them:

- Default dashboard view is a lean request feed.
- Only emergency requests are visually flagged.
- Green and amber are backend concepts, not default UI concepts.
- Category and recommended action are hidden by default.
- A `Show AI details` toggle can reveal hidden metadata.
- Bedside acknowledgment should optimize for speed.
- Emergency button behavior remains immediate and local-first.
- Default nurse workflow fields are location, patient identifier, exact request, translation when needed, received time, request status, assigned staff, and emergency flag.
- Detailed mode is for audit, clinical review, debugging, and governance, not for the everyday live ward view.

## Default-mode field policy

The product decision note should freeze these fields as the default live dashboard surface:

- `location`: room/bed or bed number.
- `patientDisplay`: approved patient name, initials, or demo-safe label.
- `requestText`: exact patient request as received.
- `englishTranslation`: visible directly under the request when the source language is not English.
- `sourceLanguage`: visible as a small translation badge when the source language is not English.
- `receivedAt`: exact local time plus relative age, for example `4:30 PM - 8 min ago`.
- `status`: `New`, `Confirmed`, `On the way`, or `Completed`.
- `assignedTo`: staff member who acknowledged or owns the request, blank when unassigned.
- `emergencyFlag`: binary flag display; emergency rows receive the only strong visual treatment.

## Detailed-mode field policy

The decision note should also freeze these fields as hidden-by-default detail:

- category
- internal urgency zone
- recommended action
- safety or escalation reason
- emergency decision source
- original language
- translation status
- translation provider/source
- translation confidence, only if reliably produced
- normalized English summary
- extracted clinical signals
- model/runtime used
- latency timings
- request ID / event ID
- device/session ID
- raw safety assessment JSON, ideally collapsible
- broker action
- failure or degraded-mode reason

## Deliverables

- a short product decision doc
- a final one-paragraph summary of the approved operating model
- a list of UI fields that stay visible by default
- a list of UI fields that move behind a toggle

## Do not do

- do not rewrite classifier logic yet
- do not expand taxonomy yet
- do not remove backend fields yet
- do not change persistence yet

## Exit criteria

This step is complete only when the product behavior is frozen clearly enough that UI and backend work can proceed without guessing.
