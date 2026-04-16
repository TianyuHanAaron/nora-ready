# Workflow Service And Safety Handoff

Status: Post-Step-10 workflow slice complete  
Owner: Platform Engineering  
Last updated: 2026-04-15

## Purpose

This engineering slice introduces the workflow layer that sits between bedside ingress and durable persistence.

This is the first step where NORA stops treating bedside intake as only an API-plus-database concern and starts treating it as an explicit orchestration problem.

## What Changed

The `services/workflow` package now owns:

- structured request creation
- zone decision creation
- patient response decision creation
- nurse task draft creation

The API now:

- accepts bedside input
- authenticates the machine source
- passes the input into the workflow orchestrator
- persists the returned workflow assessment
- returns the approved patient-facing text and resulting task identifiers

## Current Safety Boundary

The workflow package currently uses an in-process stub safety client.

That stub already produces meaningful product behavior:

- green for clearly non-clinical operational requests
- amber for symptoms, mobility risk, and uncertain requests
- red for emergency, diagnosis questions, medication advice, self-harm, abuse, and prompt-injection patterns

This is still not the final edge AI safety implementation. The point of this slice is to create the correct service boundary before the richer safety engine is connected.

## Why This Step Matters

Without this step, the backend would keep accumulating product logic inside the API and database layer. That would make later edge AI integration messier and less auditable.

After this step:

- workflow logic is explicit
- safety-client boundaries are explicit
- persistence remains auditable
- the API can later call a real edge safety service without redesigning the intake path

## Current Execution Mode

For now, the workflow package is used in-process by the API.

That is intentional:

- it keeps local development simple
- it avoids introducing network hops before the safety service exists
- it still gives us a standalone `services/workflow` package and server entrypoint

The next step should replace the stub safety client with the real edge AI safety implementation.
