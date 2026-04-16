# Teammate Progress Handoff

Status: Current internal handoff  
Owner: Founder + Commercial + Engineering  
Last updated: 2026-04-16

## Why this document exists

This document is meant to help teammates understand, in simple language:

- what NORA is
- what has actually been built so far
- what is already working
- what is only demo-ready
- what is still missing before a pilot or physical product

This is an internal alignment document, not a marketing document.

The goal is that after reading this, a teammate should be able to answer:

1. What problem does NORA solve?
2. What parts of the product are already real?
3. What can we honestly claim today?
4. What still needs to be done next?

## The one-paragraph summary

NORA is now a **software-ready prototype demo** for a hospital bedside communication product. We have built the main software pieces: bedside UI, nurse dashboard, admin console, backend API, workflow layer, Python safety service, retrofit bridge simulator, degraded/offline simulation, and demo/commercial materials. We can confidently show NORA to investors, judges, and partners as a serious software prototype. However, NORA is **not yet pilot ready** because we still need a full live rehearsal, site-specific integration validation, physical device work, and governance/security preparation.

## The shortest possible version

If someone asks, "Where are we now?" the best short answer is:

**We are beyond idea stage and beyond frontend-only demo stage. We now have a real software prototype, but we are not yet at real hospital pilot stage.**

## What problem NORA is trying to solve

The core problem is simple:

- in many hospital wards, a patient presses a call button
- the nurse knows the patient is calling, but often does not know why
- this creates ambiguity, delay, interruption, and sometimes safety risk

Examples of what the nurse may not know:

- does the patient need water?
- does the patient need help going to the toilet?
- is the patient dizzy?
- is it an urgent symptom?
- is there a language barrier?
- is this actually an emergency?

NORA tries to improve that moment.

Instead of only "patient in bed X pressed the button", the goal is:

- capture the patient need in a bounded way
- keep emergency escalation intact
- prevent dangerous AI behavior
- turn the request into a structured task for the nurse

## What NORA is and what it is not

### What NORA is

NORA is a **retrofit bedside communication layer**.

That means:

- it sits around the existing workflow
- it improves communication
- it helps nurses understand the request
- it is designed to work with existing infrastructure, not replace everything

### What NORA is not

NORA is **not**:

- an AI nurse
- a diagnosis tool
- a treatment tool
- a medication advice tool
- a certified nurse-call replacement

This is very important.

The strength of NORA is not "doing everything."
The strength of NORA is doing a **narrower thing more credibly and more safely**.

Reference:

- `docs/product/commercial-product-boundary.md`

## How the current software prototype works

The easiest way to understand the project is to follow one request from start to finish.

### Step 1. The patient interacts with the bedside UI

What we built:

- a bedside user interface
- bounded request options
- safe patient-facing response behavior
- explicit degraded or fallback behavior

What this means:

- the patient does not talk to a random open chatbot
- the interface is controlled
- the system is designed to capture need, not simulate a doctor

Why it matters:

- this is the first safety boundary
- if the bedside surface is too open, the whole product becomes harder to trust

Files:

- `apps/bedside-ui/`
- `docs/product/bedside-experience.md`

### Step 2. The request goes into the backend

What we built:

- a backend API
- ingress routes for bedside events
- persistence and workflow wiring

What this means:

- the project is no longer just UI
- requests can move through a real software system
- we can store, process, and display the results

Why it matters:

- this makes the product more than a design mockup
- it creates a real application architecture

Files:

- `services/api/`
- `docs/architecture/backend-api-foundation.md`

### Step 3. The request passes through the safety layer

What we built:

- a Python edge AI safety service
- a TypeScript client that can call it
- blocked-question behavior
- bounded response classes
- prompt-injection handling

What this means:

- the system is not simply "send prompt to model and show answer"
- patient-facing behavior is controlled
- unsafe requests can be blocked or escalated

Why it matters:

- this is one of the most important parts of the project
- without this layer, NORA would be much closer to a risky healthcare chatbot

Files:

- `services/edge-ai-safety/`
- `services/workflow/src/http-safety-client.ts`
- `services/workflow/src/runtime.ts`
- `docs/safety/edge-ai-safety-harness.md`

### Step 4. The system decides how urgent the request is

What we built:

- green / amber / red workflow logic
- structured request output
- nurse-facing priority and safety reason

What this means:

- simple operational requests can be acknowledged safely
- ambiguous symptom requests can become nurse-visible
- emergencies or dangerous requests can be escalated

Why it matters:

- the project is not trying to "solve medicine"
- it is trying to create safer and clearer operational routing

Files:

- `services/workflow/`
- `docs/safety/patient-response-policy.md`
- `docs/product/nurse-workflow.md`

### Step 5. The nurse sees a structured task

What we built:

- a nurse dashboard
- structured task views
- zone and priority display
- original wording
- AI-assisted summary
- recommended action and safety reason

What this means:

- the nurse does not only see that a button was pressed
- the nurse gets more context before entering the room

Why it matters:

- this is the core operational value of NORA
- the project is strongest when understood as a workflow product, not as a chatbot

Files:

- `apps/nurse-dashboard/`
- `docs/product/nurse-workflow.md`

### Step 6. The system proves a retrofit path

What we built:

- NORA Bridge
- integration simulator
- retry behavior
- fallback behavior for red-path delivery

What this means:

- we can show how NORA might connect into existing hospital workflows
- we are not claiming universal compatibility yet
- we are showing a believable path to adoption

Why it matters:

- hospitals will not want rip-and-replace on day one
- investors and judges need to see a credible commercialization path

Files:

- `services/nora-bridge/`
- `services/integration-sim/`
- `docs/integration/nora-bridge.md`
- `docs/integration/retrofit-strategy.md`

### Step 7. The system handles failure and degraded conditions

What we built:

- watchdog behavior
- hardware simulator
- offline buffering simulation
- emergency local fallback simulation
- replay after recovery

What this means:

- NORA does not assume perfect connectivity
- the system can demonstrate how it behaves when parts of the stack fail

Why it matters:

- hospital environments are messy
- serious healthcare products need a failure story, not just a happy path

Files:

- `device/watchdog/`
- `device/hardware-sim/`
- `docs/device/offline-and-watchdog-behavior.md`

## What has been built so far, grouped by workstream

### 1. Product surfaces

Built:

- bedside UI
- nurse dashboard
- admin console
- demo control utilities

Plain-English explanation:

These are the screens people can actually see and interact with. This means NORA is no longer just a concept in documents. It has a visible product form.

What teammates should understand:

- the bedside UI is the patient-facing side
- the nurse dashboard is where the operational value becomes obvious
- the admin console is useful mainly as proof of seriousness and configuration discipline
- the demo-control layer helps us run repeatable demos

### 2. Backend and workflow

Built:

- API service
- workflow service
- data models and persistence
- auth/token boundary
- GraphQL operator path
- REST event ingress

Plain-English explanation:

This is the part that makes the product "real software" instead of isolated screens. It receives data, processes it, stores it, and makes it available to the nurse-facing experience.

What teammates should understand:

- this is not a static demo
- there is now a real application backbone
- the product has a real internal flow

### 3. Safety system

Built:

- Python safety service
- HTTP handoff from TypeScript workflow to Python safety
- bounded patient response classes
- blocked diagnosis and prompt-injection behavior
- deterministic policy boundary

Plain-English explanation:

This is the system that keeps NORA from behaving like an unsafe open healthcare chatbot.

What teammates should understand:

- this is one of the most important achievements so far
- the product has a real safety story, not just a design intention
- we still need more real-world hardening later, but the software prototype is much stronger now than before

### 4. Integration and retrofit path

Built:

- bridge service
- integration simulator
- fallback delivery path
- red-path manual export fallback

Plain-English explanation:

This is how we show that NORA could work in the real world without forcing hospitals to replace everything first.

What teammates should understand:

- this is a commercialization enabler
- it helps answer "how would this fit into existing hospital systems?"
- it is still simulator-first, not site-validated yet

### 5. Device-side simulation

Built:

- device agent scaffolding
- watchdog service
- hardware simulator
- degraded-mode and offline simulation

Plain-English explanation:

We have not built the final physical device yet, but we have built software behavior that explains how the device should act.

What teammates should understand:

- this is useful for demos and architecture credibility
- it is not the same as having a bedside appliance on a real ward

### 6. Demo and commercial materials

Built:

- demo scripts
- operator runbook
- failure-mode plan
- investor guide
- objection handling
- pilot plan

Plain-English explanation:

We now have clearer ways to explain the project to outsiders and to keep the team aligned on what to claim.

What teammates should understand:

- this helps prevent overclaiming
- this makes demos more repeatable
- this supports investor and hackathon communication

## What has actually been verified

This section is important because "built" and "verified" are not the same thing.

We have verified:

- contract validation
- Python safety tests
- workflow build and tests
- API build and tests
- bedside UI build
- nurse dashboard build
- admin console build
- bridge demo
- degraded/offline simulator
- safety eval `20/20`
- repo-level software prototype verification

The best single command to understand current software readiness is:

```bash
pnpm software:prototype:verify
```

What this command tells us:

- the main software pieces still fit together
- the demo package still works
- the project has not quietly broken after cleanup or refactoring

## What we can honestly say today

### Safe claims

We can say:

- NORA is a serious software prototype
- NORA is demo-ready
- NORA shows bounded bedside interaction
- NORA shows structured nurse workflow
- NORA shows a real safety boundary
- NORA shows a retrofit-first integration story
- NORA shows degraded/offline behavior

### Unsafe claims

We should not say:

- NORA is production-ready for hospitals
- NORA is pilot-ready today
- NORA replaces nurse-call
- NORA diagnoses or triages patients autonomously
- NORA has already been validated on real bedside hardware

## Current readiness, explained clearly

### Demo readiness

Status:

- **GO**

Meaning:

- we can confidently show the system to investors, judges, and partners
- we can run the explicit demo-backed path
- we can tell a consistent and believable story

### Software prototype readiness

Status:

- **GO**

Meaning:

- the software stack exists
- the key components are integrated
- the current prototype is more than UI theatre

### Pilot readiness

Status:

- **NO-GO**

Meaning:

- the system is not yet ready to be described as an operational hospital pilot product

Why:

- we still need a full live rehearsal
- we still need real site integration work
- we still need physical device work
- we still need governance/security preparation

### Physical device readiness

Status:

- **NOT DONE**

Meaning:

- device behavior is simulated
- final bedside hardware has not yet been built and validated

## The biggest remaining gaps

These are the most important unresolved areas.

### Gap 1. Live software rehearsal

We still need one properly rehearsed live path with:

- PostgreSQL running
- Python safety service running
- API healthy
- operator token working
- seeded scenarios
- bedside submit working
- nurse dashboard showing live data

Why this matters:

- this moves us from "software exists" to "software has been exercised end-to-end in realistic live mode"

### Gap 2. Site-specific integration

We still need one real validated operating path beyond simulator-only proof.

Why this matters:

- commercialization depends on believable workflow fit
- the bridge story is strong, but still not site-approved or site-tested

### Gap 3. Physical bedside device

We still need:

- the actual bedside hardware prototype
- local spool on real device
- kiosk behavior on real hardware
- emergency button path on real hardware
- watchdog behavior on real hardware

Why this matters:

- the final product vision is not only software on a laptop
- it is a bedside appliance experience

### Gap 4. Governance, security, and pilot operations

We still need:

- stronger identity and access control
- privacy/security review
- clinical governance alignment
- site deployment preparation
- hospital network review

Why this matters:

- real hospital deployment depends as much on trust and governance as on code

## What teammates should say externally

### Good language

Use language like:

- "software prototype"
- "bounded bedside interaction"
- "structured nurse workflow"
- "retrofit-first"
- "safety-gated communication"
- "preserves emergency escalation"

### Bad language

Avoid language like:

- "AI nurse"
- "diagnosis assistant"
- "autonomous triage"
- "production-ready hospital product"
- "replacement for nurse-call"

## What different teammates should understand

### Product or pitch teammate

Focus on:

- the pain point
- the narrow product wedge
- why nurses benefit
- why the product is safer than a generic healthcare chatbot

### Technical teammate

Focus on:

- the product now has a real software architecture
- the safety path is more real than before
- the next job is not "invent everything"
- the next job is "close the real-world gaps"

### Commercial teammate

Focus on:

- the first wedge is one ward, not the entire hospital
- NORA augments existing workflow
- retrofit-first is a strength
- discipline in claims makes the product more credible, not less ambitious

## Recommended next priorities

If the team asks, "What should we do next?" the best answer is:

1. rehearse the full live software prototype path on Node 24
2. validate one real bridge operating path
3. build the first bedside hardware prototype
4. close the security/governance readiness gap

## Best short answer for teammates

If someone asks, "What have we done so far?" use this:

"We have turned NORA from an idea into a real software prototype. The bedside UI, nurse dashboard, admin console, backend, workflow, Python safety service, bridge simulator, degraded-mode simulation, and demo package are now in place and verified. We are strong on demo readiness, but we are not yet pilot ready because live rehearsal, real integration, hardware, and governance work still remain."

## Recommended documents to read next

- `README.md`
- `docs/commercial/pilot-readiness-review.md`
- `docs/commercial/investor-software-demo-guide.md`
- `docs/commercial/pilot-plan.md`
- `docs/demo/global-demo-script.md`
- `docs/safety/release-safety-gate.md`

## Final takeaway

The most important message for teammates is:

NORA is no longer just an idea, and it is no longer just a frontend concept demo.

It is now a real software prototype with:

- a clear product boundary
- a real software flow
- a meaningful safety story
- a believable retrofit path
- a serious demo package

The next phase is no longer "prove the concept exists."
The next phase is "turn the software prototype into something that can survive a real pilot and then a real physical device deployment."
