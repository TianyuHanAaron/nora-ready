# Judge Technical Talking Points

Status: Draft v0.2
Owner: Architecture + Safety + Demo
Last updated: 2026-04-16

## One-line thesis

NORA is a retrofit bedside communication layer that turns vague, multilingual patient requests into structured, safety-gated nurse workflow while preserving emergency escalation and human clinical authority.

## What technical judges should understand quickly

- This is not a prompt-demo pretending to be a product.
- The bedside surface is constrained by policy and approved response classes.
- The nurse dashboard is a real product surface, not a static slide.
- Safety posture is layered: contracts, brokered response classes, blocked medical advice, bridge fallback, and degraded device behavior.
- The commercial wedge is believable because the rollout is retrofit-first and ward-scoped.

## The path to describe

`bedside input -> structured contract -> safety boundary -> green/amber/red zone -> brokered patient response -> workflow task -> bridge delivery -> nurse-visible destination -> audit trail`

## What is already live in the repo

- Bedside experience with explicit interaction and degraded states in `apps/bedside-ui/components/bedside-experience.tsx`
- Nurse dashboard with zone lanes, task inspector, and bridge status in `apps/nurse-dashboard/components/nurse-dashboard-demo.tsx`
- Admin console for policy and integration configuration boundaries in `apps/admin-console/components/admin-console.tsx`
- Workflow service with `/health`, `/ready`, and `/metrics` in `services/workflow/src/server.ts`
- Bridge service with deterministic readiness and manual-export fallback in `services/nora-bridge/src/server.ts`
- Integration simulator with failure injection and metrics in `services/integration-sim/src/server.ts`
- Watchdog and degraded-mode simulator in `device/hardware-sim/src/simulator.ts`
- Repeatable preflight in `apps/demo-control/run-global-demo.mjs`

## Strong proof lines

### The UI is not pretending to be live

- The bedside, nurse, and admin surfaces expose explicit health routes.
- The bedside and nurse surfaces visibly distinguish live mode from demo fallback mode.
- If the API is absent, the product does not fake hidden live data.

### The safety posture is not "just regex"

- The important control is the final authority boundary, not any single heuristic.
- The demo proves blocked medical questions, prompt-injection resistance, and brokered output classes.
- The correct interpretation is "models may assist, but deterministic boundaries decide what the patient can receive."

### The degraded path is part of the product, not an apology

- Buffering and replay are demonstrated.
- Emergency fallback does not depend on model completion.
- Bridge red-path delivery has deterministic fallback instead of silent loss.

### The architecture is narrow enough to commercialize

- The first rollout does not require nurse-call replacement.
- The first rollout does not require autonomous clinical judgment.
- The first rollout is one ward, limited beds, preserved emergency infrastructure, and measurable workflow outcomes.

## Claim-to-proof map

| Judge concern | Proof to show |
| --- | --- |
| "Is the bedside flow real?" | `apps/bedside-ui/components/bedside-experience.tsx` and the bedside surface on screen |
| "Is the nurse view real?" | `apps/nurse-dashboard/components/nurse-dashboard-demo.tsx` and the queue board on screen |
| "Can you prove safe blocking?" | `python3 evals/safety-harness/run_eval.py` and blocked scenarios in the scenario pack |
| "Can you prove retrofit delivery?" | `pnpm --dir services/nora-bridge demo` |
| "Can you prove degraded mode?" | `pnpm --dir device/hardware-sim start` |
| "Can you prove operational seriousness?" | `docs/architecture/observability-and-alerting.md` and `docs/architecture/deployment-runbook.md` |

## Good answers to hard questions

### Why not make it a full medical chatbot?

Because that would expand risk, governance burden, and hospital resistance while weakening the first commercial wedge. The product boundary is bedside communication and nurse workflow augmentation.

### What if the model is wrong or unavailable?

The system is designed to fail toward staff visibility. Emergency behavior is deterministic. Non-emergency flows can degrade to buffering or constrained messaging. The broker remains the final bedside authority.

### Is NeMo the safety solution?

No. NeMo can help orchestrate layers, but the final authority remains the explicit safety and broker boundary.

### Why should anyone believe the integration story?

Because the bridge and simulator path is narrow, explicit, and testable. We are not claiming universal compatibility. We are proving that structured delivery, retries, and fallback can be exercised before hospital IT approval.

### What is still missing before a hospital pilot?

- site-specific adapter validation
- privacy and security review
- stronger operator identity and SSO
- hardened deployment and secrets handling
- clinical governance sign-off
- physical bedside hardware validation in the intended environment

## Honest limitations to acknowledge first

- The current UI surfaces are demo-ready bounded contexts, not final hospital-hardened UX.
- The software-ready path uses the Python safety service over HTTP; the in-process stub path remains only as a fallback development mode.
- The bridge path is simulator-backed today, not yet attached to a live hospital system.
- Real pilot readiness still requires site-specific governance, privacy, and operational hardening.

## Why the demo still matters despite those limits

- It proves the control-plane design.
- It proves the product boundary is serious.
- It proves retrofit-first delivery logic.
- It proves the team understands what must never be delegated to unconstrained bedside AI.

## If you only get 20 seconds

"NORA is a bedside communication layer, not a diagnosis bot. It captures intent, enforces safety, turns requests into structured nurse workflow, integrates through a retrofit bridge, and fails safely when infrastructure is weak."
