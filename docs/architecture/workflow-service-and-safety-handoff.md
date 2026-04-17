# Workflow Service And Safety Handoff

Status: Post-Step-4 workflow state-machine refactor complete
Owner: Platform Engineering
Last updated: 2026-04-17

## Purpose

This engineering slice turns the workflow layer into the primary request lifecycle state machine that sits between bedside ingress and durable persistence.

NORA no longer treats bedside output as a direct by-product of the safety client. The safety layer now returns structured request and safety disposition data, and workflow deterministically derives the bedside status from request state.

## What Changed

The `services/workflow` package now owns:

- request lifecycle state
- state transitions triggered by bedside input, safety policy, operator action, bridge events, and degraded fallback
- mapping from state to approved response class and template key
- mapping from state to bridge intent and audit action
- final derived bedside status messaging

The safety client now owns only:

- structured request creation
- zone decision creation
- safety disposition creation
- nurse task draft creation

The API now:

- accepts bedside input
- authenticates the machine source
- passes the input into the workflow orchestrator
- persists the returned workflow assessment
- returns the workflow-derived bedside status and resulting task identifiers

## Current Safety Boundary

The workflow package supports two runtime modes:

- `edge_ai_http` for the software-ready path that calls the Python edge safety service
- `in_process_stub` as a deterministic fallback mode for local development and narrow test cases

The software prototype path should prefer `edge_ai_http`. The stub path remains useful for isolated local testing, but it is no longer the intended proof path for the full software demo.

## Why This Step Matters

Without this step, the backend would keep accumulating product logic inside the API and database layer. That would make later edge AI integration messier and less auditable.

After this step:

- workflow logic is explicit
- safety-client boundaries are explicit
- request state ownership is explicit
- bedside status is derived from workflow state, not from response-generation semantics
- persistence remains auditable
- the API can later call a real edge safety service without redesigning the intake path

## Current Execution Mode

For now, the workflow package is used in-process by the API.

That is intentional:

- it keeps local development simple
- it avoids introducing network hops before the safety service exists
- it still gives us a standalone `services/workflow` package and server entrypoint

The next step should focus on live environment rehearsal, bridge/site validation, and physical-device integration while keeping the safety layer focused on structured, bounded policy outputs.
