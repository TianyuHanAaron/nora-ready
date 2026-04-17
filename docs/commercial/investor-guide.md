# Investor Presentation Guide

## Purpose

This guide is the source of truth for how to present NORA to investors. It combines the old investor demo guidance, objection handling, commercial wedge, and pilot-path framing into one document.

## Core investor message

NORA is building a safer bedside communication layer for hospitals. Instead of treating the bedside as a chatbot problem, NORA treats it as a workflow and safety problem: capture the request, structure it, route it safely, and return only bounded patient-facing status output.

## What you are trying to prove in the room

You are not trying to prove that NORA is already hospital-production-ready.

You are trying to prove that:

- the problem is real and frequent
- the product wedge is sharper than "another healthcare chatbot"
- the safety architecture is credible
- the software prototype already demonstrates the core loop
- there is a believable retrofit-first path toward a narrow pilot

## Recommended demo mode

Use the honest demo-backed path unless you have separately rehearsed the full live stack on the actual presentation machine.

Recommended command path:

```bash
pnpm demo:global
pnpm demo:surfaces
```

If the live stack has been rehearsed successfully, you can optionally show the live-backed path. Do not improvise that in the room.

## Suggested presentation structure

### 1. Open with the problem

Suggested framing:

"Hospitals still rely on very simple bedside call systems for a communication problem that is actually rich, repetitive, and operationally important. The system knows someone wants help, but not what kind of help, how urgent it is, or what status the patient has already been given."

### 2. Introduce the product

Suggested framing:

"NORA turns the bedside call interaction into a bounded communication and workflow system. It helps capture the request, structure it for staff, and return safe status updates to the patient."

### 3. Explain the product boundary clearly

Suggested framing:

"NORA is not a bedside chatbot and not a diagnostic product. The AI helps understand the request, but final bedside behavior is tightly controlled through approved response classes and workflow state."

### 4. Show the demo

Recommended beats:

- comfort request
- translation or multilingual request
- amber symptom concern
- blocked dangerous medical question
- retrofit bridge fallback
- degraded/offline hardware simulation

### 5. Explain why the safety architecture matters

Suggested framing:

"The moat is not just the interface. It is the safety-controlled architecture. We do not let the bedside device improvise medical conversation. The system uses AI for understanding, then uses policy and workflow to control what reaches the patient."

### 6. Close on the first commercial wedge

Suggested framing:

"The first commercial wedge is narrow and believable: a bounded ward pilot focused on bedside request capture, workflow visibility, and safer communication, not broad autonomous clinical behavior."

## Recommended 6-minute talk track

### 0:00 to 0:45

Explain the pain point:

- bedside communication is common
- the existing call button is too dumb
- staff lose context
- patients get poor status visibility

### 0:45 to 1:30

Explain what NORA is:

- safety-gated bedside communication
- structured workflow
- retrofit-first path

### 1:30 to 3:30

Run the bedside and nurse workflow demo:

- request comes in
- structured task appears
- bounded bedside acknowledgement appears
- dangerous question is blocked

### 3:30 to 4:30

Show bridge and degraded proof:

- retrofit-first delivery story
- deterministic red fallback
- offline/degraded handling

### 4:30 to 5:15

Explain why this is not just a chatbot:

- AI is used to understand
- policy and workflow control bedside behavior
- emergency and degraded behavior remain explicit

### 5:15 to 6:00

Close on the commercial wedge:

- narrow ward pilot
- retrofit-first deployment model
- workflow improvement before broad platform expansion

## What to emphasize

- strong pain point
- narrow, credible product wedge
- safety architecture
- bounded bedside behavior
- retrofit-first path
- believable pilot path

## What not to claim

Do not say:

- NORA diagnoses patients
- NORA replaces nurses
- NORA replaces certified nurse-call infrastructure today
- NORA is already hospital-production-ready
- NORA is a general-purpose bedside AI companion

## The most important investor questions and good answers

### "Isn’t this just another healthcare chatbot?"

No. The point of NORA is that it is not an unrestricted bedside chatbot. The system uses AI for understanding, then enforces bounded, workflow-safe patient-facing output.

### "Why won’t incumbents build this?"

Incumbents often own pieces of the workflow or communications stack, but the opportunity is in the layer that connects bedside requests, safety gating, workflow state, and retrofit-friendly deployment. NORA is focused on that narrow but valuable layer.

### "How do you prevent unsafe AI behavior?"

The system uses a safety harness that constrains the bedside output. AI can help structure the request, but it does not get final authority to freely talk to the patient. The final bedside response is gated through approved classes, templates, workflow state, and deterministic safety logic.

### "What is the first paid deployment?"

The first believable paid path is a narrow ward pilot focused on bounded request capture, workflow visibility, and staff communication improvement, not broad autonomous clinical AI.

### "Why can this be venture-scale if the first wedge is narrow?"

Because the bedside communication and workflow layer is a recurring operational layer across wards, hospitals, and potentially multiple care settings. The initial wedge should stay narrow, but the category can still expand if the team proves trust, integration, and workflow value.

## Pilot path you can describe honestly

The credible near-term path is:

1. keep the investor/demo story software-backed and bounded
2. prove one rehearsed live stack end to end
3. validate one real operating path for bridge delivery
4. build the first bedside hardware implementation
5. run a narrow ward-style pilot conversation from that base

That is believable. Broader claims are not necessary.

## If something breaks in the room

If a live-backed element breaks:

- stay calm
- switch to the demo-backed path
- show the passing safety eval evidence
- show the bridge demo output
- show the degraded/offline simulation output
- keep the product claim narrow and honest

Investors generally forgive controlled demo scope more than they forgive overclaiming.

## Suggested follow-up package

After the meeting, send:

- the investor deck
- a short written product summary
- the safety architecture summary
- the bounded-demo narrative
- the narrow pilot path

## Final rule

The best investor presentation for NORA is not the one that sounds biggest. It is the one that sounds most credible while still showing that the category is important and the architecture is defensible.
