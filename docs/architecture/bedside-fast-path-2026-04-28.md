# Bedside Fast Path

Date: 2026-04-28

This note records the first reduced-latency bedside path implemented during the emergency-first pivot.

## Product Intent

The bedside UI should not wait for deep AI classification before acknowledging explicit emergency input.

The first implementation covers only explicit emergency intent:

- emergency button
- hardware button
- long-press request emergency

Semantic emergency detection for free-text symptoms remains a later step after clinician taxonomy review.

## Implemented Path

For explicit emergency input:

1. Bedside UI submits to `/api/requests`.
2. The route builds the same live API event envelope as before.
3. The route starts upstream `/device/events` ingest as a guarded background attempt.
4. The route immediately returns an approved local emergency response.
5. The bedside UI shows `EMERGENCY_ESCALATED`, red zone, and `p1_critical`.

This keeps patient-facing emergency acknowledgment local-first while still attempting to notify the live workflow.

## Safety Boundaries

- This does not add new medical phrases.
- This does not weaken emergency escalation.
- This does not change semantic classification.
- Background upstream failure is intentionally swallowed in the route because the patient-facing emergency acknowledgment must not wait on transport.

## Measurement

Regression test:

- `apps/bedside-ui/tests/requests-route.test.ts`

The test stubs upstream `fetch` with a promise that never resolves. The emergency route must still return within 50 ms.

Before implementation:

- test failed with `route waited for upstream emergency ingest`

After implementation:

- test passes and returns `EMERGENCY_ESCALATED`, `emergency_local_fallback`, red zone, `p1_critical`

## Remaining Work

- Add real latency telemetry for bedside acknowledgment, upstream dispatch, and translation.
- Add clinician-reviewed semantic emergency fast path after taxonomy sign-off.
- Decide whether background dispatch needs a durable local queue for production/serverless deployment.
