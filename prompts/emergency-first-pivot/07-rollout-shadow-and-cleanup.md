# Skill Prompt 07: Rollout, Shadow Mode, and Cleanup

## Use this prompt when

The emergency-first UI and contract changes are implemented and you need a safe rollout path.

## Goal

Roll out the emergency-first product shape without losing observability into the old classification system.

## Strategy

Keep the old taxonomy and deeper metadata running in the background for one transition period.

Use that period to compare:

- explicit `emergencyFlag`
- old category/zone behavior
- bedside latency
- false negatives for emergency-like prompts

## Deliverables

- shadow comparison metrics or logs
- a cleanup list of fields that can now be deprecated
- final documentation update for the new product model

## Cleanup candidates after rollout confidence

- category shown by default in nurse dashboard
- recommended action shown by default in nurse dashboard
- strong UI dependency on green/amber
- stale tests that assume taxonomy-heavy nurse views
- default UI logic that infers emergency display from category, zone, or recommended action
- any duplicate row fields that show both exact request text and normalized summary in default mode

## Required docs to update

- `README.md`
- `NORA-ALGORITHM-REPORT.md`
- `BEGINNER-GUIDE.md`
- `DEVELOPER-SETUP.md`
- `REPO-GUIDE.md`

## Success criteria

- emergency-first UI is the default experience
- hidden AI detail remains available behind toggle
- bedside is faster
- emergency misses are tracked closely
- deeper taxonomy remains available internally until you consciously retire or redesign it
- default mode preserves location, patient, exact request, translation when needed, received time, status, assignment, and emergency flag

## Final checkpoint question

Before removing old UI detail permanently, answer:

- Is emergency flagging clinically acceptable?
- Is bedside speed improved enough?
- Are hidden details still sufficient for audit/review?
- Is the old taxonomy still needed as a backend-only system?
