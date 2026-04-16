# Docker

Container and local development orchestration.

Current Step 8 stack:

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

Application service containers will be added after service code exists.
