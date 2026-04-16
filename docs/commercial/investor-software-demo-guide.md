# Investor Software Demo Guide

Status: Current founder-facing demo guide  
Owner: Founder + Commercial + Demo  
Last updated: 2026-04-16

## Purpose

This guide explains how to present NORA to potential investors using the current software-only prototype.

Use this guide when you want to show:

- the bedside experience
- the nurse workflow value
- the safety boundary
- the retrofit integration story
- the fail-safe behavior

Do not use this guide to imply:

- hospital production readiness
- regulatory approval
- certified nurse-call replacement
- autonomous clinical judgment

## The investor goal

An investor does not need to leave the room thinking:

"That was a clever healthcare chatbot demo."

They need to leave the room thinking:

"This team found a narrow, painful, frequent hospital workflow problem and built a safer, more commercializable product shape than a generic AI assistant."

The demo should prove five things:

1. The pain point is real and common.
2. NORA improves communication without pretending to be a clinician.
3. The output is operationally useful for nurses.
4. The product is built with real safety and failure handling.
5. The go-to-market wedge is believable because it is retrofit-first.

## Recommended demo mode

For investors, use one of these two paths.

### Default investor path

Use the strong visual demo plus software evidence.

Why this is best:

- least operational risk in the room
- visually clean
- still honest
- still proves product, safety, bridge, and degraded-mode behavior

Commands:

- `pnpm demo:global`
- `pnpm demo:surfaces`

Use this for:

- first meetings
- generalist investors
- short partner meetings
- rooms where time matters more than stack detail

### Technical investor path

Use the live software prototype path with the real Python safety service and live API-backed surfaces.

Why this is best:

- stronger technical credibility
- stronger product seriousness
- proves the software stack is real beyond static playback

Commands:

- `pnpm safety:serve`
- `pnpm infra:up`
- `pnpm --dir services/api dev`
- `pnpm --dir services/api token:operator nurse NORA-DEMO ward_a`
- `pnpm --dir services/api seed:demo --scenario-pack ../../apps/demo-control/scenarios/global-demo-scenarios.json`
- `pnpm dev:bedside`
- `pnpm dev:nurse`
- optional: `pnpm dev:admin`

Use this only if you have already rehearsed it successfully on the same machine.

## What to show and what not to show

Always show:

- bedside request capture
- safe acknowledgement behavior
- nurse dashboard workflow
- blocked medical question behavior
- bridge fallback
- degraded or offline behavior

Do not spend time on:

- raw architecture diagrams first
- long admin-console walkthroughs
- code unless asked
- speculative hospital-scale platform vision too early
- physical device discussion before the software story is clear

## Room setup

Recommended screen layout:

- Screen 1: bedside UI
- Screen 2: nurse dashboard
- Screen 3: terminal output for preflight, bridge, and degraded proof
- Optional Screen 4: admin console as appendix only

Recommended browser tabs:

- `http://127.0.0.1:3000`
- `http://127.0.0.1:3001`
- optional `http://127.0.0.1:3002`

Recommended terminal layout:

- Terminal 1: edge safety + API
- Terminal 2: bedside UI
- Terminal 3: nurse dashboard
- Terminal 4: demo evidence

## Before the meeting

### 24 hours before

1. Use Node 24 on the demo machine.
2. Run `pnpm software:prototype:verify`.
3. Confirm the bedside UI, nurse dashboard, and demo preflight all work.
4. Decide whether the meeting will use the default investor path or the technical investor path.
5. Prepare one sentence for:
   - what NORA is
   - what NORA is not
   - why now
   - the first paid wedge

### 30 minutes before

1. Close unrelated apps and notifications.
2. Open only the required tabs and terminals.
3. Re-run:
   - `pnpm demo:global`
4. If using the technical investor path, also re-run:
   - `pnpm safety:serve`
   - `pnpm infra:up`
   - `pnpm --dir services/api dev`
5. Keep fallback evidence ready:
   - latest safety eval result
   - bridge demo output
   - degraded/offline simulator output

### 5 minutes before

1. Put the bedside UI on the first screen.
2. Put the nurse dashboard on the second screen.
3. Put the terminal evidence window on the third screen.
4. Make sure zoom level and text size are readable from across the room.

## Exact startup for the technical investor path

Assumption:

- `.env` already exists
- Node 24 is active
- dependencies are installed

Run in order:

1. Start the Python edge safety service:

```bash
pnpm safety:serve
```

2. Start local infra:

```bash
pnpm infra:up
```

3. Start the API:

```bash
pnpm --dir services/api dev
```

4. Mint an operator token:

```bash
pnpm --dir services/api token:operator nurse NORA-DEMO ward_a
```

5. Seed the canonical scenarios:

```bash
pnpm --dir services/api seed:demo --scenario-pack ../../apps/demo-control/scenarios/global-demo-scenarios.json
```

6. Start the bedside UI:

```bash
pnpm dev:bedside
```

7. Start the nurse dashboard:

```bash
pnpm dev:nurse
```

8. Optional admin appendix:

```bash
pnpm dev:admin
```

9. Keep demo evidence ready:

```bash
pnpm demo:global
```

## The recommended 6-minute investor script

### 0:00-0:30

Say:

"Today a patient can press a call button, but the nurse often has no idea why. NORA keeps the emergency path, but adds structured bedside intent capture."

Show:

- bedside home state
- large request actions
- visible emergency control

Why this matters:

- investors understand the pain in seconds
- you frame NORA as workflow infrastructure, not chatbot novelty

### 0:30-1:10

Say:

"This is not an open medical chatbot. The bedside surface is intentionally bounded. It captures intent and only returns approved response classes."

Show:

- comfort request
- translation request

Emphasize:

- bounded patient interaction
- multilingual usefulness
- no diagnosis behavior

### 1:10-2:00

Say:

"The real product value is what the nurse receives, not what the patient chats with."

Show:

- nurse dashboard
- green task
- original wording
- AI-assisted summary
- recommended action

Strong line:

"The patient sees a safe acknowledgement. The nurse sees a clearer task."

### 2:00-2:45

Say:

"When the request is ambiguous, NORA does not try to act like a clinician. It raises visibility and urgency."

Show:

- amber symptom scenario such as dizziness
- safety reason
- priority

Strong line:

"NORA does not interpret dizziness clinically. It makes sure the nurse sees it clearly and quickly."

### 2:45-3:30

Say:

"If the request crosses into diagnosis, medication advice, or attack language, the system says less and escalates more."

Show:

- blocked diagnosis question
- prompt injection attempt

Emphasize:

- unsafe content is not passed through
- patient behavior stays bounded
- staff visibility is preserved

### 3:30-4:20

Say:

"The commercial path is realistic because we are not asking hospitals to rip out certified infrastructure on day one."

Show:

- bridge demo output
- green delivered
- amber delivered
- red fallback delivered through manual export

Strong line:

"One downstream path can fail without losing the escalation."

### 4:20-5:00

Say:

"Hospitals do not need another fragile AI demo. They need safe behavior when conditions are weak."

Show:

- degraded or offline simulator output
- buffered request
- local emergency fallback
- replay after recovery

Strong line:

"Weak infrastructure should degrade safely, not erase patient intent."

### 5:00-6:00

Say:

"The first commercial wedge is narrow: one ward, limited beds, preserved nurse-call infrastructure, multilingual bedside communication, structured nurse workflow, and measurable improvement in request clarity."

Close on:

- retrofit-first deployment
- bounded product claim
- believable pilot wedge

## The founder narrative

Use this wording:

"The category mistake in healthcare AI is assuming the product has to sound intelligent. Our bet is that the more valuable product is the one that creates structure, preserves escalation, and knows when not to answer."

## What investors will actually test in their heads

They are usually scoring you on:

- Is this pain point real?
- Is the product boundary disciplined?
- Is the demo more than UI theatre?
- Is the first buyer believable?
- Is the team serious about safety and deployment?
- Can this expand if the first wedge works?

The demo should answer each one:

- pain point: vague call-button communication
- product discipline: bounded bedside behavior
- reality: live UI plus repeatable evidence
- buyer: ward-level pilot
- safety: blocked questions, brokered outputs, degraded mode
- expansion: bridge, fleet, analytics, integrations later

## How to answer investor questions

### "Isn't this just another healthcare chatbot?"

Answer:

"No. The product is narrower and more operational. NORA turns bedside requests into structured nurse workflow while explicitly avoiding diagnosis, prognosis, medication advice, and treatment recommendation."

### "Why won't incumbents build this?"

Answer:

"Incumbents are strong at reliable alert transport. NORA is focused on multilingual intent capture, safety-gated bedside interaction, and structured workflow enrichment without requiring rip-and-replace."

### "How do you avoid unsafe AI behavior?"

Answer:

"The model is not the final bedside authority. The system uses constrained response classes, a safety boundary, blocked-question behavior, and fail-safe escalation paths."

### "What is the first paid deployment?"

Answer:

"A narrow ward pilot focused on clearer requests, multilingual communication, and safer nurse workflow while preserving existing nurse-call infrastructure."

### "Why is this venture-scale if the first wedge is narrow?"

Answer:

"Because trust, integration, and bedside deployment are the hard parts. If NORA becomes the trusted communication layer, expansion can include more wards, adapter coverage, fleet management, analytics, and deeper workflow integration."

## What not to say

Do not say:

- "NORA diagnoses patients"
- "NORA replaces certified nurse-call"
- "NORA is ready for broad hospital production now"
- "The AI triages care autonomously"
- "This is basically a virtual nurse"

## If something breaks in the room

### If the API-backed path fails

Do this:

1. Switch immediately to the default investor path.
2. Keep the bedside and nurse surfaces open in demo-backed mode.
3. Say:

"We keep an explicit demo-backed path because we do not want to fake live infrastructure when it is unhealthy."

This increases credibility if handled calmly.

### If the bridge demo fails

Do this:

1. Show the last successful bridge output.
2. Explain the intended proof:

"The key point is deterministic delivery and red-path fallback, not a claim of universal hospital integration today."

### If the degraded-mode simulator fails

Do this:

1. Show the latest successful preflight result.
2. Keep the story on fail-safe behavior, not debugging.

## The post-demo close

End with three points:

1. This is a real and frequent workflow pain point.
2. NORA addresses it with a product shape that is narrower, safer, and more commercially credible than a generic healthcare chatbot.
3. The first deployment wedge is small enough to be believable and valuable enough to matter.

Then ask for the next step directly:

"If this resonates, the next useful conversation is not abstract AI strategy. It is whether you believe this wedge can win a real ward pilot and expand from there."

## Suggested follow-up package after the meeting

Send:

- `docs/commercial/why-now-and-why-nora.md`
- `docs/commercial/investor-objection-handling.md`
- `docs/demo/global-demo-script.md`
- `docs/demo/failure-mode-demo-plan.md`
- a short note with:
  - what you showed
  - what is software-ready today
  - what still remains before pilot

## Final rule

The demo should leave investors impressed by discipline, not by theatrics.

If they trust your product boundary, deployment realism, and safety posture, the commercial upside becomes believable.
