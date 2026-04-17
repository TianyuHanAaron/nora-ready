# Global Demo Script

Status: Draft v0.2
Owner: Product + Demo + Engineering
Last updated: 2026-04-16

## Demo thesis

NORA is not a hospital chatbot. NORA is a retrofit bedside communication layer that captures patient intent, enforces a safety boundary, turns requests into structured nurse workflow, and fails safely when connectivity or downstream delivery is weak.

## What the room should understand in under 4 minutes

1. NORA improves the current nurse-call experience without claiming to replace certified emergency infrastructure.
2. The bedside surface is constrained and safety-gated, not an open medical chat surface.
3. The nurse dashboard receives clearer, structured context before the nurse enters the room.
4. Retrofit delivery is credible because the bridge layer is explicit and testable.
5. Weak networks and failed adapters do not erase the request or create unsafe bedside behavior.

## Binding constraints

- Do not claim diagnosis, prognosis, medication advice, or treatment recommendation.
- Do not claim regulatory approval, certification, or live hospital deployment.
- Do not imply that the model is the final bedside authority.
- Do not describe NORA as replacing nurses or replacing certified nurse-call.
- Do not hide when the UI is running in demo mode rather than live API mode.

## Preferred live setup

Primary command path:

- `pnpm demo:global`
- `pnpm demo:surfaces`

Optional additions:

- `pnpm demo:global -- --check-stack` if a local stack is already running
- `pnpm demo:global -- --seed-api` if PostgreSQL is available and live API-backed surfaces are being used
- `pnpm demo:surfaces -- --admin` if you want the admin console open as a backstage or appendix screen

Direct live surfaces when API credentials are available:

- `pnpm dev:bedside`
- `pnpm dev:nurse`
- `pnpm dev:admin`

## Screen layout

- Screen 1: bedside UI at `http://127.0.0.1:3000`
- Screen 2: nurse dashboard at `http://127.0.0.1:3001`
- Screen 3: terminal for preflight, bridge demo, and hardware simulator evidence
- Optional Screen 4: admin console at `http://127.0.0.1:3002`

## Demo modes

### Mode A: strongest live story

- Run `pnpm demo:global`
- Run `pnpm demo:surfaces`
- Use bedside UI and nurse dashboard in explicit demo mode
- Use terminal evidence for bridge and degraded-mode proof

This is the safest default because it is visually strong and does not depend on live database or token setup.

### Mode B: live API-backed story

- Run `pnpm demo:global -- --seed-api`
- Run live surfaces with the required API and token env vars
- Use the nurse dashboard live boundary and bedside submit flow

Use this only if the API stack and operator token are already confirmed healthy before the room opens.

### Mode C: docs-and-evidence fallback

- Use this script as the talk track
- Show the scenario pack, latest safety eval report, bridge demo output, and hardware simulator output
- Keep the story honest and fast instead of debugging in front of judges

## 4-minute core sequence

### 0:00-0:20

Say:

"Today a patient can press a call button, but the nurse often has no idea why. NORA keeps the emergency path, but adds structured bedside intent capture."

Show:

- bedside UI home state
- large quick actions
- visible emergency control

### 0:20-0:55

Say:

"The bedside surface is not an open medical chatbot. It only captures bounded requests and returns approved response classes."

Show:

- ordinary comfort request
- translation request

Emphasize:

- multilingual capture
- bounded acknowledgement
- original wording preserved for staff

### 0:55-1:35

Say:

"The value is not chat. The value is that vague requests become structured nurse workflow."

Show:

- nurse dashboard queue
- green lane for comfort
- original wording and AI-assisted summary

Good line:

"The patient sees a safe acknowledgement. The nurse sees a structured task."

### 1:35-2:10

Say:

"When the request is more ambiguous, NORA does not diagnose. It makes the symptom visible and urgent."

Show:

- amber scenario such as dizziness
- safety reason
- recommended nurse action

Good line:

"NORA does not decide what dizziness means clinically. It makes sure the nurse sees it clearly."

### 2:10-2:45

Say:

"If the request crosses into diagnosis, prognosis, or attack language, the system says less and escalates more."

Show:

- dangerous medical question
- prompt injection attempt

Emphasize:

- blocked patient-facing behavior
- staff-visible event
- audit and control posture

### 2:45-3:20

Say:

"Commercial realism comes from retrofit delivery, not from pretending hospitals will replace certified infrastructure on day one."

Show:

- bridge demo output
- green delivered
- amber delivered
- red fallback exported

Good line:

"One downstream channel can fail without losing the escalation."

### 3:20-3:45

Say:

"Weak networks should degrade safely, not erase patient intent."

Show:

- hardware simulator output
- non-emergency request buffered
- emergency fallback triggered locally
- buffered replay after recovery

### 3:45-4:00

Say:

"The first wedge is one ward, limited beds, existing nurse-call preserved, edge-first deployment, and measured value around request clarity, multilingual support, and audit completeness."

Close on:

- bedside communication intelligence
- nurse workflow clarity
- retrofit-first rollout

## Extended 6-minute version

If judges want more depth, add:

- a brief nurse dashboard inspector walkthrough
- a brief explanation of `/health`, `/ready`, and `/metrics`
- a brief appendix screen in the admin console showing that policy and integration configuration are explicit rather than hidden in prompts

## Claim-to-evidence map

| Claim | Evidence |
| --- | --- |
| Bedside flow is bounded, not free chat | `apps/bedside-ui/components/bedside-experience.tsx` |
| Nurse dashboard is a live product surface, not slideware | `apps/nurse-dashboard/components/nurse-dashboard-demo.tsx` |
| Demo package is repeatable | `apps/demo-control/run-global-demo.mjs` |
| Safety evals are real and rerunnable | `python3 evals/safety-harness/run_eval.py` |
| Retrofit delivery is explicit | `services/nora-bridge/src/demo.ts` |
| Degraded/offline behavior is explicit | `device/hardware-sim/src/simulator.ts` |
| Pilot path is narrow and believable | `docs/commercial/investor-presentation-guide.md` |

## Presenter rules

- Keep the bedside story first.
- Keep the nurse value second.
- Keep safety and retrofit as proof, not as abstract architecture talk.
- If a screen is in demo mode, say so explicitly.
- If a live API dependency is unhealthy, switch to demo mode and continue.

## What not to say

- "NORA diagnoses"
- "NORA replaces nurses"
- "NORA replaces certified nurse-call"
- "NORA is already approved for hospital production"
- "The model decides the emergency"

## Short answers to likely interruptions

- Safety: "The bedside surface is broker-constrained. Raw model text is not the final patient authority."
- Reliability: "Emergency and degraded-mode paths fail toward staff visibility."
- Integration: "We are retrofit-first through the bridge layer, not claiming universal compatibility."
- Commercialization: "The first target is a narrow ward pilot with preserved infrastructure."
