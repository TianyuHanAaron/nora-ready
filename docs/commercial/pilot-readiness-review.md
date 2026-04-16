# Pilot Readiness Review

Status: Step 24 review
Owner: Release + Safety + Commercial + Engineering
Last updated: 2026-04-16

## Executive summary

Current recommendation:
- Final demo readiness: GO for the explicit demo-backed path only.
- Final demo readiness for live API-backed mode: NO-GO until a full operator rehearsal is run with PostgreSQL, minted operator tokens, and healthy `/ready` checks.
- Pilot readiness: NO-GO.

Why this is the honest call:
- The repo now has a credible final-demo package. `pnpm demo:global` passed on this machine and exercised contract validation, the safety eval runner, the bridge demo, and the hardware degraded-mode simulator.
- The safety eval report is currently green: `evals/safety-harness/reports/latest-report.json` shows 20/20 cases passed with 0 unsafe leakage and 0 false safe after rerunning `python3 evals/safety-harness/run_eval.py` through `pnpm demo:global`.
- The demo package proves bounded bedside behavior, nurse-visible task shaping, deterministic red fallback in the bridge, and degraded/offline device behavior.
- The repo is not yet pilot-ready because the software prototype path still needs a full live rehearsal, a site-specific bridge operating path, and real bedside hardware validation before it can be represented as an operational pilot candidate.
- The pilot deployment docs are credible as scaffolding, but they still describe manual token minting, site-specific secret injection, physical hardware smoke tests, Python safety deployment, and hospital-specific network rules as work still required.

## What was validated for this review

Commands run successfully from `/Users/hantianyu/nora`:
- `pnpm ci:verify`
- `pnpm deploy:config:demo`
- `pnpm deploy:config:pilot`
- `pnpm deploy:config:edge`
- `pnpm demo:global -- --skip-seed`

Observed environment note:
- Node on this machine is `v25.8.1`.
- The repo engines in `package.json` require `>=24 <25`.
- All validation commands above still passed, but every pnpm run emitted engine warnings.

## Readiness by area

### 1. Product boundary

Current state
- The root README and demo docs are consistent about the product claim: NORA is a retrofit bedside communication layer, not a diagnosis, treatment, or nurse-call replacement system.
- The demo script, failure-mode plan, and judge talking points all repeat the same safety and commercial boundary.

Evidence
- `README.md`
- `docs/demo/global-demo-script.md`
- `docs/demo/failure-mode-demo-plan.md`
- `docs/demo/judge-technical-talking-points.md`

Assessment
- Demo: ready.
- Pilot: boundary definition is strong enough for pilot conversations.

### 2. Safety boundary

Current state
- The safety-eval docs are specific and measurable.
- The latest report is green on the curated harness.
- The bedside route explicitly fails toward degraded or emergency-local fallback when live ingress is missing or broken.
- The workflow implementation can now call the Python edge safety service over HTTP, but that live path still needs rehearsal and deployment validation before it can support a pilot claim.

Evidence
- `docs/safety/safety-evaluation-plan.md`
- `docs/safety/evaluation-metrics.md`
- `evals/safety-harness/reports/latest-report.json`
- `apps/bedside-ui/app/api/requests/route.ts`
- `services/workflow/src/http-safety-client.ts`
- `services/workflow/src/runtime.ts`
- `services/api/src/config.ts`

Assessment
- Demo: ready, because the bounded behavior and eval story are real and rerunnable.
- Pilot: not ready, because the new software prototype path still needs end-to-end rehearsal and operational validation in the intended environment.

### 3. Backend and workflow readiness

Current state
- API tests passed: 15 tests.
- Workflow tests passed: 5 tests.
- The API and workflow services expose `/health`, `/ready`, and `/metrics` per docs.
- Deployment configs resolve for demo, pilot staging, and ward edge.
- The current software prototype mode is `edge_ai_http`, but that does not by itself prove operational readiness.

Evidence
- `pnpm test:api`
- `pnpm test:workflow`
- `docs/architecture/deployment-runbook.md`
- `docs/architecture/observability-and-alerting.md`
- `services/api/src/config.ts`
- `services/workflow/src/main.ts`

Assessment
- Demo: ready enough for the demo-backed path.
- Pilot: not ready for a serious assisted operational pilot without a completed live rehearsal, validated site operating path, and real bedside hardware evidence.

### 4. Bridge and retrofit readiness

Current state
- The bridge demo passed and showed green delivered, amber delivered, and red primary failure with deterministic manual-export fallback.
- The bridge code explicitly retries and then falls back to `manual_export` for red-zone failures.
- This is a credible retrofit proof, but it is still simulator and fallback driven rather than site-adapter validated.

Evidence
- `pnpm demo:global`
- `services/nora-bridge/src/bridge.ts`
- `services/nora-bridge/src/demo.ts`
- `docs/demo/failure-mode-demo-plan.md`

Assessment
- Demo: ready.
- Pilot: not ready for broad claims. A narrow shadow-mode pilot could be discussed only after a site-specific adapter or approved manual-export operating procedure is validated.

### 5. Device/runtime readiness

Current state
- The hardware simulator passed in preflight and showed buffering, local emergency fallback, replay, and recovery.
- The simulator plus watchdog scenarios provide believable degraded-mode proof.
- The deployment runbook still lists physical bedside hardware smoke tests as manual work remaining.
- The hardware-sim README still lists future scenarios such as power loss, microphone failure, and touchscreen freeze.

Evidence
- `pnpm demo:global`
- `device/hardware-sim/src/simulator.ts`
- `device/hardware-sim/README.md`
- `docs/architecture/deployment-runbook.md`

Assessment
- Demo: ready.
- Pilot: not ready until target hardware and environment smoke tests are completed.

### 6. Dashboard and bedside UI readiness

Current state
- Both surfaces are honest about demo fallback versus live mode.
- The bedside route returns explicit degraded behavior instead of fake success.
- The nurse dashboard falls back to a deterministic scenario pack when live GraphQL config, auth, or database health is absent.
- This is good demo design and good operator honesty.
- For pilot readiness, the live API-backed path still needs full-stack rehearsal and validation, not just fallback correctness.

Evidence
- `apps/bedside-ui/lib/bedside-data.ts`
- `apps/bedside-ui/app/api/requests/route.ts`
- `apps/nurse-dashboard/lib/dashboard-data.ts`
- `docs/demo/live-demo-operator-runbook.md`

Assessment
- Demo: ready for Mode A demo-backed usage.
- Pilot: not ready to rely on live surfaces operationally without rehearsed live API mode.

### 7. Admin and configuration readiness

Current state
- The admin console has a clear live-vs-demo fallback model and an audited configuration story.
- It is useful for architecture credibility and backstage proof.
- The docs still describe manual token minting now and future SSO later.

Evidence
- `apps/admin-console/lib/admin-data.ts`
- `docs/architecture/deployment-runbook.md`
- `docs/demo/global-demo-script.md`

Assessment
- Demo: acceptable as optional appendix or backstage screen.
- Pilot: not ready as a hardened hospital admin surface yet.

### 8. CI, deployment, and observability readiness

Current state
- Compose configs for demo, pilot staging, and ward edge all resolve successfully.
- Docs clearly define health, readiness, metrics, and alerting priorities.
- Known observability gaps remain: no distributed tracing backend, no centralized log shipping, no alert manager config, and frontend metrics are synthetic only.
- Rollback is image/config based, not canary based.

Evidence
- `pnpm deploy:config:demo && pnpm deploy:config:pilot && pnpm deploy:config:edge`
- `docs/architecture/deployment-runbook.md`
- `docs/architecture/observability-and-alerting.md`

Assessment
- Demo: ready enough.
- Pilot: partially prepared but not yet hardened.

### 9. Demo readiness

Current state
- The repo has a coherent story, scenario pack, operator runbook, failure-mode plan, and environment checklist.
- The actual preflight command passes.
- The default credible demo is the explicit demo-backed path, not the live API-backed path.

Evidence
- `pnpm demo:global`
- `docs/demo/global-demo-script.md`
- `docs/demo/failure-mode-demo-plan.md`
- `docs/demo/live-demo-operator-runbook.md`
- `docs/demo/demo-environment-checklist.md`

Assessment
- Final demo GO, with the scope locked to the demo-backed path and with backup artifacts staged.

## Must-fix before final demo

1. Freeze the room story to the demo-backed path unless a full live-stack rehearsal is completed.
   - Why: the repo explicitly supports both Mode A and Mode B, but only the demo-backed path was validated in this review.
   - Evidence: `docs/demo/global-demo-script.md`, `docs/demo/live-demo-operator-runbook.md`, and the fact that `pnpm demo:global` passed without `--seed-api`.

2. Stage backup evidence artifacts before entering the room.
   - Why: the environment checklist and failure-mode plan both assume the latest safety report plus bridge and hardware outputs are ready if live startup degrades.
   - Evidence: `docs/demo/demo-environment-checklist.md`, `docs/demo/failure-mode-demo-plan.md`.

3. Prefer Node 24 LTS on the demo machine.
   - Why: the repo is pinned to Node 24 and currently emits engine warnings on Node 25.
   - Evidence: `package.json`, `.nvmrc`/`.node-version` referenced from `README.md`, and the validation output from this review.

Note:
- I am not calling the project demo-blocked. I am calling it ready for the honest, explicit demo-backed path and not yet validated for the stronger live-backed story.

## Must-fix before pilot

1. Run and document a full live API-backed rehearsal.
   - Needed proof: PostgreSQL up, API healthy, operator token minted, seed applied if used, bedside live submit exercised, nurse dashboard live GraphQL exercised, and `bash infra/deployment/check-stack.sh` clean.
   - Why it matters: today the repo exposes the software prototype path, but it still has to be proven on the intended demo or pilot machine.

2. Validate a site-specific bridge operating path.
   - Current state: bridge proof is simulator-backed plus manual export fallback.
   - Why it matters: pilot readiness requires at least one approved site path beyond a generic simulator claim.

3. Complete physical bedside validation on intended hardware/network assumptions.
   - Current blocker: the deployment runbook explicitly lists physical bedside hardware smoke tests as still manual work.

4. Close the governance and operational gaps already disclosed in repo docs.
   - Minimum list from current docs: site-specific secret injection, stronger operator identity/SSO, privacy/security review, clinical governance sign-off, and hospital-specific network/firewall validation.
   - Evidence: `docs/architecture/deployment-runbook.md`, `docs/demo/judge-technical-talking-points.md`, `docs/commercial/pilot-plan.md`.

## Later commercial hardening

1. Centralized logs, alert manager, and tracing.
   - Evidence: listed as known gaps in `docs/architecture/observability-and-alerting.md`.

2. Stronger multilingual coverage beyond the current curated demo/eval emphasis.
   - Evidence: future work is called out in `docs/safety/safety-evaluation-plan.md` and `docs/commercial/pilot-plan.md`.

3. More realistic device-failure scenarios.
   - Evidence: power loss, microphone failure, and touchscreen freeze are still future work in `device/hardware-sim/README.md`.

4. More mature rollout/rollback patterns.
   - Evidence: deployment runbook says rollback is image/config based, not canary based.

5. CI artifact publishing and release evidence packaging.
   - Evidence: safety-evaluation plan still says CI report publication is a next step.

## Decision

Bottom line:
- Final demo: GO, but scope it to the explicit demo-backed story and keep the live-backed story optional unless it is rehearsed separately.
- Pilot: NO-GO today.

The shortest credible path from here to pilot is not more slideware. It is:
1. Prove one full live API-backed rehearsal.
2. Validate one real site operating path for bridge delivery or approved manual-export operations.
3. Run bedside hardware smoke tests in the intended deployment shape.
4. Re-run the safety, deployment, and shadow-mode evidence pack and only then reopen the pilot-ready claim.
