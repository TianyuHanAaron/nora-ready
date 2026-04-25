# Docker

Container and local development orchestration.

Current local dependency stack:

- PostgreSQL 18.
- Redis-compatible local queue/cache service using Redis 8.
- Optional Adminer database browser.
- Optional Mailpit email capture.

Run:

```bash
make infra-up
```

Or:

```bash
pnpm infra:up
```

Start optional tools:

```bash
make infra-tools
```

Validate:

```bash
make infra-config
```

If Docker reports that it cannot connect to the daemon, start Docker Desktop and rerun the command.

Application service containers live in the deployment compose files under `infra/deployment/`; the root Compose stack stays focused on local dependencies.
