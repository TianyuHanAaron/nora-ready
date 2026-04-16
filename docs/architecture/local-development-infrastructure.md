# Local Development Infrastructure

Status: Draft v0.1  
Owner: Infrastructure and Engineering  
Last updated: 2026-04-15

This document defines the Step 8 local development infrastructure for NORA.

Step 22 adds separate executable deployment bundles under `infra/deployment/` for:

- demo packaging
- pilot staging packaging
- ward-edge deployment assumptions

## Purpose

The local stack provides durable dependencies before application services exist:

- PostgreSQL for durable state, audit metadata, and transactional outbox.
- Redis-compatible service for queue/cache/locks.
- Optional Adminer for local database inspection.
- Optional Mailpit for future notification testing.

Application containers are handled separately in Step 22 deployment assets under `infra/deployment/`.

## Files

- `compose.yaml`
- `.env.example`
- `.dockerignore`
- `Makefile`
- `infra/docker/postgres/initdb/001-bootstrap.sql`
- `infra/docker/redis/redis.conf`
- `infra/deployment/demo-compose.yaml`
- `infra/deployment/pilot-staging-compose.yaml`
- `infra/deployment/ward-edge-compose.yaml`

## Commands

Copy the local environment template:

```bash
cp .env.example .env
```

Validate Compose configuration:

```bash
make infra-config
```

Start core dependencies:

```bash
make infra-up
```

Start optional local tools:

```bash
make infra-tools
```

Show containers:

```bash
make infra-ps
```

Follow logs:

```bash
make infra-logs
```

Stop containers:

```bash
make infra-down
```

Delete local volumes:

```bash
make infra-clean
```

## Ports

| Service | Port | Purpose |
| --- | --- | --- |
| PostgreSQL | `5432` | Durable local database |
| Redis | `6379` | Queue/cache/locks |
| Adminer | `8080` | Optional database browser |
| Mailpit SMTP | `1025` | Optional local email capture |
| Mailpit Web | `8025` | Optional local email UI |

## Database Names

The bootstrap script creates:

- `nora_dev`
- `nora_test`

Both databases enable `pgcrypto` for future UUID and hashing use.

## Environment Variables

The default local variables are in `.env.example`.

Rules:

- Do not commit `.env`.
- Do not use real patient data locally.
- Do not use real hospital credentials locally.
- Rotate demo credentials before any public demo.

## Current Limits

This step does not yet define:

- API service container.
- Workflow service container.
- Edge AI safety container.
- NORA Bridge container.
- Integration simulator container.
- Web app containers.
- Migrations.
- Seed data.

Those are added in later steps after service code exists. The root `compose.yaml` remains the lightweight dependency stack for local engineering, while full deployable bundles now live under `infra/deployment/`.

## Troubleshooting

If `make infra-up` fails with:

```txt
Cannot connect to the Docker daemon
```

Start Docker Desktop first, then rerun:

```bash
make infra-up
```

If images are not already present, Docker will download:

- `postgres:18`
- `redis:8-alpine`

Optional tools may also download:

- `adminer:5`
- `axllent/mailpit:v1.27`

## Safety Alignment

The local infrastructure must support safety development without cloud dependencies.

Local development defaults:

- `WORKFLOW_EXECUTION_MODE=edge_ai_http`
- `NORA_EDGE_AI_SAFETY_URL=http://127.0.0.1:4020`
- `NORA_LLM_MODE=edge_ai_service`
- `NORA_ENABLE_CLOUD_LLM=false`

This keeps the software prototype local-first while still running the real Python safety harness rather than a fake patient-facing model path.
