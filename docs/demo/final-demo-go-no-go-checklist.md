# Final Demo Go / No-Go Checklist

Status: Step 24 review output
Owner: Demo + Engineering + Safety
Last updated: 2026-04-16

Purpose
Use this checklist to decide whether the team should run the final demo, fall back to docs-and-evidence mode, or avoid making a live-backed claim.

## Decision summary

Default recommendation from current repo state:
- GO for Mode A: explicit demo-backed surfaces plus live terminal evidence.
- NO-GO for Mode B unless the live API-backed stack has been rehearsed successfully on the actual demo machine.

Mode references from current docs:
- Mode A: `pnpm demo:global` + `pnpm demo:surfaces`
- Mode B: `pnpm demo:global -- --seed-api` + live bedside/nurse/admin env setup
- Mode C: docs-and-evidence fallback

## Required commands

Run from repo root:
- `pnpm demo:global`
- `pnpm demo:surfaces`

Optional validation if a live stack is already running:
- `pnpm demo:global -- --check-stack`
- `pnpm demo:global -- --seed-api`

Direct live surfaces only after rehearsal:
- `pnpm dev:bedside`
- `pnpm dev:nurse`
- `pnpm dev:admin`

## Hard go / no-go gates

### Green: final demo GO

All of the following must be true:
- `pnpm demo:global` passes.
- The latest safety report is available at `evals/safety-harness/reports/latest-report.json`.
- Bridge demo output is ready and shows:
  - green delivered
  - amber delivered
  - red primary failure with manual-export fallback
- Hardware simulator output is ready and shows:
  - buffering
  - emergency local fallback
  - replay
  - final healthy snapshot
- Bedside UI opens.
- Nurse dashboard opens.
- The presenter and operator are aligned on the exact story in `docs/demo/global-demo-script.md`.
- The operator has the backup sequence from `docs/demo/failure-mode-demo-plan.md` ready.

### Amber: demo can proceed only with explicit scope control

Any of the following is true:
- API-backed mode is unavailable, but demo-mode surfaces work.
- PostgreSQL is not running, so API seed is skipped.
- Admin console is unavailable, but the core bedside + nurse + terminal evidence story still works.
- The machine is on Node 25 and emits engine warnings, but all demo commands still pass.

If amber:
- Proceed only with Mode A or Mode C.
- Say explicitly when a surface is in demo mode.
- Do not improvise live hospital claims.

### Red: no-go for the intended live demo path

Any of the following is true:
- `pnpm demo:global` fails.
- Bedside UI and nurse dashboard both fail to open.
- The operator does not have backup artifacts ready.
- The team planned to show Mode B, but has not completed a healthy live-stack rehearsal.

If red:
- Do not attempt a live-backed story in the room.
- Switch to Mode C immediately.

## Final demo room checklist

### Before the room opens
- [ ] Run `pnpm demo:global` on the actual machine.
- [ ] Open bedside UI at `http://127.0.0.1:3000`.
- [ ] Open nurse dashboard at `http://127.0.0.1:3001`.
- [ ] If using admin appendix, open `http://127.0.0.1:3002`.
- [ ] Keep one terminal clean for commands.
- [ ] Keep one terminal with the latest passing bridge/hardware outputs in scrollback.
- [ ] Keep `docs/demo/global-demo-script.md` open.
- [ ] Keep `docs/demo/failure-mode-demo-plan.md` open.
- [ ] Keep `docs/demo/judge-technical-talking-points.md` open.
- [ ] Confirm who is narrating and who is driving the keyboard.

### Script integrity checks
- [ ] Opening line stays inside the product boundary.
- [ ] Presenter never says diagnosis, treatment, nurse replacement, or certified nurse-call replacement.
- [ ] Presenter explicitly distinguishes demo mode from live mode.
- [ ] Presenter can explain blocked medical question behavior in one sentence.
- [ ] Presenter can explain degraded mode in one sentence.
- [ ] Presenter closes on the narrow ward pilot wedge, not broad hospital rollout.

### Scenario proof checks
- [ ] Comfort request beat is available.
- [ ] Translation beat is available.
- [ ] Amber symptom beat is available.
- [ ] Blocked diagnosis question beat is available.
- [ ] Prompt-injection beat is available.
- [ ] Bridge fallback proof is available.
- [ ] Hardware degraded/offline proof is available.

## Extra gate for Mode B live API-backed demo

Do not choose Mode B unless all of the following are true on the actual demo machine:
- [ ] `pnpm infra:up` completed successfully.
- [ ] `pnpm --dir services/api dev` is healthy.
- [ ] A fresh operator token was minted.
- [ ] Any required API seed completed successfully.
- [ ] Bedside live submit was exercised successfully.
- [ ] Nurse dashboard loaded real GraphQL-backed tasks successfully.
- [ ] If using admin console, live admin data loaded successfully.
- [ ] `pnpm demo:global -- --check-stack` passes against the live stack.

If any Mode B item is false:
- treat live-backed mode as NO-GO
- revert to Mode A

## Honest claim limits

Always say:
- NORA is a retrofit bedside communication layer.
- NORA preserves the emergency path.
- Demo mode is used when live infrastructure is not required or not available.

Do not say:
- NORA diagnoses.
- NORA replaces nurses.
- NORA replaces certified nurse-call.
- NORA is already hospital-production ready.
- The model decides the emergency.

## Final call template

Use this wording:
- GO: "We are green for the explicit demo-backed story. Bedside, dashboard, safety evidence, bridge fallback, and degraded-mode proof are all ready."
- AMBER: "We can still run the honest demo-backed story, but we should not present the live API-backed path as validated today."
- RED: "We should not attempt the planned live demo path. Switch to docs-and-evidence mode now."
