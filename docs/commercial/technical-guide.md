# Technical Teammate Guide

## Purpose

This guide explains what NORA is today from an engineering point of view, what has actually been built, what has been verified, and what still remains before anyone should describe it as pilot-ready or hardware-ready.

## One-paragraph summary

NORA is currently a software prototype for a bounded bedside communication system. A patient request comes in through the bedside surface, passes through a safety harness that extracts structure and assigns a safe bounded output, then moves into a workflow layer that creates a nurse-visible task and returns only approved request-and-status messages to the bedside. The system also demonstrates retrofit delivery behavior, degraded/offline behavior, and safety evaluation evidence. It is investor-demo ready, but it is not yet a production hospital system, not yet a pilot-ready deployment, and not yet a finished bedside hardware device.

## Product boundary

NORA is:

- a bounded bedside request-and-status system
- a safety-gated workflow layer for nurse communication
- a retrofit-first software architecture
- a controlled AI-assisted understanding system

NORA is not:

- a free bedside chatbot
- a diagnosis or prognosis system
- an autonomous triage engine
- a certified nurse-call replacement
- a finished bedside hardware appliance

## Current software architecture

### Bedside layer

The patient-facing software lives in `apps/bedside-ui/`.

Its job is to:

- capture a request from the patient
- show only approved status messaging
- reflect degraded or fallback states honestly
- avoid conversational bedside behavior

### Nurse workflow layer

The operator-facing workflow surface lives in `apps/nurse-dashboard/`.

Its job is to:

- show structured tasks
- display workflow state
- expose red / amber / green visibility
- show approved patient announcement history
- support task confirmation and progression

### Admin and governance layer

The governance surface lives in `apps/admin-console/`.

Its job is to:

- show policy and message governance settings
- expose bounded response-class configuration
- support audit-minded admin review

### API and persistence layer

The main backend lives in `services/api/`.

Its job is to:

- accept bedside input
- authenticate machine and operator boundaries
- persist requests, tasks, events, and announcements
- expose REST and GraphQL boundaries for the product surfaces

### Workflow layer

The request orchestration layer lives in `services/workflow/`.

Its job is to:

- own request lifecycle state
- turn safety output into workflow state
- map workflow state to approved bedside output
- preserve nurse visibility and escalation behavior

### Edge safety layer

The bounded AI safety layer lives in `services/edge-ai-safety/`.

Its job is to:

- normalize input
- detect prompt attacks and unsafe categories
- extract structured intent
- assign zone support data
- choose a bounded response class and template key
- emit audit evidence
- fail safely when models are unavailable

### Retrofit layer

The retrofit and adapter layer lives in `services/nora-bridge/` and `services/integration-sim/`.

Its job is to:

- deliver structured workflow events outward
- prove fallback behavior when primary delivery paths fail
- support demonstration of a retrofit-first operating model

### Device-side simulation layer

The device runtime simulation lives in `device/nora-agent/`, `device/watchdog/`, and `device/hardware-sim/`.

Its job is to:

- simulate bedside-runtime behavior
- simulate degraded and offline conditions
- prove local buffering and emergency fallback logic

## End-to-end software flow

### 1. Patient input enters the bedside layer

The patient uses the bedside surface to submit a request. In the software prototype this is represented through the bedside UI. In the future physical device, this same flow will be triggered by the bedside hardware interface.

### 2. The request reaches the backend boundary

The API receives the bedside event, validates the machine context, and forwards the input into the workflow orchestrator.

### 3. The workflow layer calls the safety layer

The workflow service uses either the Python edge-safety HTTP path or a narrow deterministic stub fallback. The intended software prototype path is the Python edge-safety service.

### 4. The safety layer produces structured, gated output

The safety layer does not generate open bedside chat. Instead it produces:

- structured request data
- safety classification
- zone decision support
- approved `responseClass`
- approved `templateKey`
- audit data

### 5. The workflow layer derives request state

The workflow layer converts that safety output into a bounded request lifecycle such as:

- `received`
- `nurse_notified`
- `confirmed`
- `in_progress`
- `staff_on_the_way`
- `escalated`
- `degraded`

### 6. The bedside receives only approved status output

The bedside layer shows or speaks only approved request-and-status messages from the shared catalog. It does not improvise unrestricted text.

### 7. The nurse dashboard receives a structured task

The dashboard shows the request with workflow state, urgency context, approved announcement history, and bridge/runtime visibility.

### 8. Bridge and degraded behavior remain explicit

If delivery or runtime conditions degrade, the system demonstrates:

- retry and fallback behavior in the bridge
- degraded-state signaling
- offline buffering
- emergency local fallback behavior

## How the safety harness works technically

The most important architectural point is that AI is used to understand and structure the request, but AI does not get final authority over bedside behavior.

### Layer 1. Input normalization and attack detection

The system first examines what came in. It checks for obvious unsafe or adversarial patterns before trying to act on the request.

### Layer 2. Structured extraction

The system extracts a request category and structured meaning from messy patient wording.

### Layer 3. Zone decision

The system classifies the request into a bounded safety zone such as green, amber, or red.

### Layer 4. Bounded response selection

The safety layer chooses an approved response class and template key instead of free bedside wording.

### Layer 5. Workflow state mapping

The workflow layer translates the safety decision into a deterministic request lifecycle state.

### Layer 6. Deterministic broker authority

The final bedside behavior is controlled by a deterministic policy/broker layer, not by unconstrained model output.

### Layer 7. Audit evidence

The system records the important decisions so the team can explain what happened and review the path later.

### Layer 8. Safe degradation

If the system cannot complete the ideal path, it falls toward safer bounded behavior instead of pretending everything worked.

## What has been built

Today the repo contains:

- a bedside software surface
- a nurse workflow surface
- an admin/governance surface
- an API and persistence layer
- a workflow state machine
- a Python safety harness
- a bounded message catalog
- contract schemas and examples
- a retrofit bridge demo
- device degraded/offline simulation
- safety evaluation tooling
- demo scripts and operator materials

## What has been verified

The software prototype has repo-level proof, not just architecture notes.

Important verification signals:

- contracts validation passes
- Python safety tests pass
- workflow tests and builds pass
- API build passes
- bedside, nurse, and admin builds pass
- bridge demo passes
- degraded/offline hardware simulation passes
- the safety eval report currently passes `15/15`

The strongest single command for current software readiness remains:

```bash
pnpm software:prototype:verify
```

## Current readiness

### Investor demo readiness

Yes. The software package is ready for an honest investor demo if the team uses the bounded demo-backed path and keeps claims inside the current evidence.

### Software prototype readiness

Yes. The repo now supports a coherent software-only prototype story with safety harness, workflow, nurse surface, bedside surface, and retrofit/degraded proof.

### Pilot readiness

No. The project still needs a full live rehearsal, a validated site-specific operating path, and more governance and environment hardening before it should be presented as pilot-ready.

### Physical device readiness

No. The physical bedside device remains a later implementation phase. The current repo proves the software model, not the final bedside hardware appliance.

## Technical gaps still open

The biggest remaining technical gaps are:

- a fully rehearsed live API-backed deployment path on the intended environment
- site-specific bridge validation beyond simulator-driven proof
- physical bedside hardware implementation and field validation
- hospital deployment hardening and governance work

## What technical teammates should say

Good language:

- "NORA is a bounded bedside request-and-status system."
- "The AI helps understand requests, but it does not freely talk to patients."
- "The repo proves safety-gated bedside behavior, workflow state, and degraded-mode handling."

Bad language:

- "The bedside AI talks to patients like a nurse."
- "It is already hospital production-ready."
- "It replaces nurse-call today."

## Immediate next technical priorities

1. Standardize the demo and development machine on Node 24 LTS.
2. Rehearse one fully live API-backed path end to end.
3. Validate one real bridge operating path beyond the simulator story.
4. Build and test the first bedside hardware runtime.
5. Close the pilot-specific security, governance, and deployment gaps.

## Final takeaway

The repo now represents a serious software prototype with a bounded bedside architecture. The most important thing for technical teammates to remember is that the product is no longer "safe reply generation." It is "AI-assisted request understanding plus deterministic workflow and approved bedside status behavior."
