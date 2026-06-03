# Skill Prompt 02: Lean Nurse Dashboard Default

## Use this prompt when

The product direction is approved and you need to simplify the nurse dashboard to match the emergency-first blueprint.

## Goal

Make the nurse dashboard default view lean, request-centric, and emergency-first.

## Design target

The default table is an operational ward board. It should answer:

- who is asking
- where they are
- what they said
- when they asked
- who is handling it
- whether it is emergency-flagged

The default table should show:

- location
- patient identifier
- request
- received time
- status
- assigned staff
- emergency flag

Normal requests should remain readable but visually quiet.
Emergency requests should stand out immediately.

## Final default attributes

The default nurse dashboard row should include these fields and no extra AI metadata:

| Attribute | Required behavior |
| --- | --- |
| `location` | Show room/bed or bed number. This is the primary physical routing field. |
| `patientDisplay` | Show the approved patient display name. Use initials or demo-safe labels in public/demo mode. |
| `requestText` | Show the exact patient request. Do not replace it with the normalized summary. |
| `englishTranslation` | If the request is non-English, show the English translation directly under the original request. If English, do not show a translation line. |
| `sourceLanguage` | If the request is non-English, show a small badge such as `Translated from Mandarin`. |
| `receivedAt` | Show exact local time plus relative age, for example `4:30 PM - 8 min ago`. |
| `status` | Show `New`, `Confirmed`, `On the way`, or `Completed`. |
| `assignedTo` | Show the staff member who acknowledged or owns the request. Blank or `Unassigned` is acceptable for new requests. |
| `emergencyFlag` | Show a binary `Flagged` badge only when true. Unflagged rows should not show green/amber labels. |

The final default table shape should be:

| Location | Patient | Request | Received | Status | Assigned To | Flag |
| --- | --- | --- | --- | --- | --- | --- |

## Existing files to inspect

- `apps/nurse-dashboard/lib/dashboard-data.ts`
- `apps/nurse-dashboard/lib/dashboard-types.ts`
- `apps/nurse-dashboard/components/nurse-dashboard-demo.tsx`
- `apps/nurse-dashboard/tests/dashboard-data.test.ts`

## Implementation intent

Change the default presentation so that:

- `category` is not shown inline by default
- `recommendedAction` is not shown inline by default
- `safetyReason` is not shown inline by default
- `zone` or `green/amber/red` is not shown inline by default
- `normalizedSummary` is not used as the primary request text
- emergency rows receive the only strong visual flag treatment
- non-emergency rows behave like a normal feed
- status and assignment remain visible because they are operational nursing fields, not AI detail

## Required output shape

Default row should show:

- location
- patient
- exact request text
- English translation under the request when source language is not English
- source language badge when source language is not English
- received time with exact time and relative age
- request status
- assigned staff/owner
- emergency flag badge only when flagged

## Deliverables

- updated dashboard row model for lean mode
- updated dashboard rendering
- updated tests for emergency flag visibility
- updated tests proving non-emergency rows do not show category, zone, or recommended action by default
- updated tests proving exact request text and non-English translation remain visible

## Do not do

- do not remove hidden data from API yet
- do not delete category/recommendedAction from types yet
- do not redesign the entire dashboard information architecture
- do not hide time, patient identity, status, or assignment in the name of being lean

## Exit criteria

The nurse dashboard must still function with live data, but a first-time user should experience it as an emergency-flagging board, not a taxonomy board.
