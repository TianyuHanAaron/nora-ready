# Infrastructure

Local development, CI, edge appliance, and deployment assets.

Primary owner: Platform and DevOps Engineering

Owned areas:

- `docker/`: Docker Compose and container definitions.
- `edge-appliance/`: ward edge deployment notes.
- `ci/`: CI configuration and quality gates.
- `deployment/`: staging and pilot deployment runbooks.

Infrastructure should support repeatable local development before production deployment.

Current local infrastructure:

- `compose.yaml`
- `.env.example`
- `infra/docker/postgres/initdb/001-bootstrap.sql`
- `infra/docker/redis/redis.conf`
- `infra/docker/node-workspace.Dockerfile`
- `infra/deployment/demo-compose.yaml`
- `infra/deployment/pilot-staging-compose.yaml`
- `infra/deployment/ward-edge-compose.yaml`
- `docs/architecture/local-development-infrastructure.md`

Current maintenance focus:

- Keep local infrastructure production-like enough to exercise workflow, safety, and audit boundaries early.
- Keep CI gates running contract validation, typechecks, tests, safety evals, builds, and deployment config validation before demo-only automation.
- Keep edge-appliance and deployment work aligned with the retrofit, edge-first commercial architecture.
