# Dashboard Demo Scenarios

## Objective

The dashboard demo should prove that NORA creates structured nurse workflow, not another chatbot wrapper.

## Live-Backed Path

Use the live dashboard when the API is running, operator auth is available, and the backend reports the database as reachable.

Demonstrate:

- a green operational request rendered as a structured task
- an amber symptom-bearing request with clear nurse visibility
- a red request with obvious escalation posture
- audit timeline visibility on the selected task
- bridge delivery status or an explicit missing-data state

## Demo Fallback Path

Use fallback mode when:

- the API is not running
- the operator token is missing or invalid
- the database is unhealthy
- you intentionally force `NORA_DASHBOARD_DATA_MODE=demo`

Demonstrate:

- the banner explicitly saying the dashboard is demo-backed
- the same 3-zone board still working without pretending to be live
- danger and prompt-injection scenarios staying nurse-visible or blocked

## Presenter Notes

- Say `AI-assisted summary`, never `AI diagnosis`.
- Point out that original wording is preserved.
- Point out that missing telemetry is shown as missing, not hidden.
- Point out that NORA augments workflow while preserving existing emergency paths.
