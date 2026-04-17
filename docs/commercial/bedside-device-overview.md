# NORA Physical Device Outline

## Purpose

This document explains the proposed physical NORA bedside device in a commercial and presentation-friendly way. It is not the full engineering specification. It is the commercial-facing outline of what the bedside hardware should be, what it should do, and why that form factor matters.

## One-sentence definition

NORA should become a minimalist bedside request-and-status device that captures patient requests safely, shows clear device state, and connects into the NORA safety and workflow system without behaving like an unrestricted bedside chatbot.

## Why a physical device matters

The software prototype proves the safety-gated workflow model, but a physical bedside device is what turns NORA into a believable hospital product.

The hardware matters because it makes NORA:

- visible at the bedside
- simple to understand
- easy to trigger under stress
- more credible than a web demo alone
- easier to position as a real hospital workflow product rather than only an app concept

## Product role

The physical device should not be presented as a medical-answering machine.

Its role is much narrower and stronger:

- capture a patient request
- provide bounded acknowledgement or status feedback
- preserve an explicit emergency path
- show device state clearly
- feed the request into the NORA safety and workflow system

In other words, the device is a bedside communication endpoint, not a bedside AI companion.

## Recommended form factor

The recommended commercial direction is a minimalist bedside unit with:

- a large primary request button
- a visible status LED
- a small microphone opening or microphone array
- a discreet speaker opening for tones or approved short spoken output
- a compact enclosure that can sit on a bedside table or mount near the bed
- wired power / PoE or other reliable hospital-friendly power path

## Visual design direction

The device should look:

- clean
- quiet
- modern
- clinical but not intimidating
- premium without looking futuristic
- simple enough that a patient understands it immediately

Recommended industrial design language:

- matte white or off-white housing
- soft rounded edges
- minimal seams
- no flashy screen-heavy look
- no consumer smart-speaker styling
- no sci-fi or robotic aesthetic

The product should feel more like a calm hospital utility device than a gadget.

## Recommended bedside interaction model

The simplest commercial story is a button-first device.

### Standard request path

Recommended interaction:

1. The patient presses the main button.
2. The device enters capture mode.
3. The patient speaks a short request.
4. The device ends capture.
5. The system returns a bounded acknowledgement such as:
   - "Request received. Nurse notified."
   - "Your request has been confirmed."
   - "A nurse is on the way."

### Emergency path

The emergency path should remain explicit and immediate.

For the first commercial concept, the stronger design is:

- a separate emergency input or a clearly differentiated emergency interaction path
- immediate red/emergency signaling
- no waiting for AI completion
- no dependency on free conversation

## Recommended visible feedback

The device should communicate state simply and clearly.

Suggested visual language:

- idle / ready: no light or soft white/blue ready cue
- listening / capture active: blue or soft white active cue
- request accepted: green LED
- degraded / offline buffering: amber LED
- emergency fallback: flashing red plus alarm tone

The LED language should be easy to understand and should not require a screen to explain basic device state.

## Audio behavior

Audio should stay minimal and bounded.

The device may use:

- a short ready chime
- a short confirmation tone
- a short degraded warning tone
- a local emergency alarm tone
- approved short spoken status messages from the NORA message catalog

The device should not behave like an open conversational speaker.

## Microphone role

The microphone exists to support bounded request capture, not open-ended bedside conversation.

Commercially, that matters because it keeps the product aligned with the NORA safety model:

- capture request
- structure request
- route request
- return approved status

not:

- free bedside chat
- medical advice
- unrestricted conversation

## Placement in the ward

The bedside device should be believable in a real hospital environment.

Likely placement options:

- mounted on or near the bed rail
- mounted on an arm near the patient
- placed on a compact bedside stand
- connected neatly to power/network without consumer-looking cable clutter

The device should look like something that belongs in a ward, not a home smart speaker placed in a hospital room.

## Relationship to the software system

Commercially, the device should be described as one part of the broader NORA architecture.

The bedside device handles:

- input capture
- local feedback
- local degraded behavior
- emergency local fallback

The backend / ward-edge system handles:

- safety harness
- request classification
- workflow state
- nurse visibility
- integration / bridge behavior

This split is important because it makes the device easier to trust and easier to commercialize.

## What the first physical prototype should prove

The first hardware prototype does not need to prove everything.

It should prove these points well:

- the bedside interaction is simple
- the hardware looks believable in a ward
- the request can be captured and acknowledged
- emergency behavior is explicit
- degraded state is visible
- the device feels like a real product direction, not just a screen mockup

## What not to overclaim

Do not present the first device as:

- hospital production hardware
- a certified nurse-call replacement
- a finished industrial design
- a fully validated infection-control-compliant bedside appliance

Present it as:

- the first believable bedside hardware expression of the NORA product

## Commercial value of the device concept

The physical device improves the commercial story because it helps investors, clinicians, and partners see that NORA is not just software looking for a problem.

It shows:

- a real bedside wedge
- a clearer path to deployment
- stronger product seriousness
- a more defensible workflow position than generic healthcare chat products

## Recommended positioning line

Use this line in decks or conversations:

NORA’s physical bedside device is a minimalist request-and-status endpoint designed to replace the "dumb button" experience with a safer, structured, workflow-connected bedside interaction.

## Current truth

Today, the repo proves the software architecture and the bounded bedside model. The physical device remains the next product expression, not something already finished in production form.
