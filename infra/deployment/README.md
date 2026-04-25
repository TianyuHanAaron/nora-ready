# Deployment

Deployment assets and runbook entry points for demo, pilot-staging, and ward-edge assumptions.

## Current assets

- `infra/deployment/demo-compose.yaml`
- `infra/deployment/pilot-staging-compose.yaml`
- `infra/deployment/ward-edge-compose.yaml`
- `infra/deployment/env/demo.env.example`
- `infra/deployment/env/pilot-staging.env.example`
- `infra/deployment/env/ward-edge.env.example`
- `infra/deployment/check-stack.sh`
- `docs/architecture/deployment-runbook.md`

## Target environments

- Local development via the root `compose.yaml` dependency stack
- Demo environment with all key apps and services
- Pilot staging with core services plus operator surfaces
- Ward-edge deployment assumptions for workflow and bridge components

## Commands

Validate deployment files:

```bash
pnpm deploy:config:demo
pnpm deploy:config:pilot
pnpm deploy:config:edge
```

Run the post-deploy HTTP checks:

```bash
bash infra/deployment/check-stack.sh
```

## Current limits

- these compose files do not yet include the Python edge AI safety service as a production image
- operator tokens still need manual minting or environment injection
- hospital-specific secret stores and ingress rules remain site work
- rollback is documented and procedural, not yet fully automated
