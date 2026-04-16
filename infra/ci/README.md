# CI

Continuous integration and repeatable quality gates for NORA.

## Current assets

- `.github/workflows/ci.yml`
- root scripts:
  - `pnpm ci:typecheck`
  - `pnpm ci:test`
  - `pnpm ci:safety`
  - `pnpm ci:build`
  - `pnpm ci:verify`

## Current gates

The GitHub Actions workflow runs three jobs:

1. `quality`
   - `pnpm install --frozen-lockfile`
   - `pnpm contracts:validate`
   - `pnpm ci:typecheck`
   - `pnpm ci:test`

2. `safety`
   - Python safety harness unit tests
   - `python evals/safety-harness/run_eval.py`
   - uploads the JSON safety report as a build artifact

3. `build-and-config`
   - `pnpm ci:build`
   - validates deployment compose files with:
     - `pnpm deploy:config:demo`
     - `pnpm deploy:config:pilot`
     - `pnpm deploy:config:edge`

## What is intentionally not automated yet

- real hospital integration connectivity
- bedside hardware smoke tests on physical devices
- edge appliance image builds for site-specific hardware
- secret injection and real operator token minting
- vulnerability scanning and SBOM generation

Those belong in later hardening after the deployment baseline is stable.
