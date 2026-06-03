# Beginner Guide

Use this guide if you are starting from zero and want a working local NORA environment.

It has two parts:

1. first-time machine setup
2. terminal-by-terminal commands to run the local stack and stop it cleanly

## Part 1: First-Time Setup

### 1. Install the base tools

NORA expects:

- Node 24
- `pnpm` 10
- Python 3.12
- Ollama
- Docker Desktop or another way to run PostgreSQL and Redis locally

Version files in the repo:

- `.nvmrc`
- `.node-version`
- `.python-version`

Recommended checks:

```bash
node -v
pnpm -v
python3 --version
ollama --version
docker --version
```

### 2. Clone the repo and install dependencies

```bash
git clone <your-remote-url> nora
cd nora
pnpm install
```

### 3. Copy `.env.example` to `.env`

```bash
cp .env.example .env
```

### 4. Download Gemma 4 with Ollama

The repo default is:

- `NORA_LOCAL_LLM_PROVIDER=ollama`
- `NORA_LOCAL_LLM_MODEL=gemma4:e4b`

Start Ollama:

```bash
ollama serve
```

In another terminal, pull the model:

```bash
ollama pull gemma4:e4b
```

Check that the model is available:

```bash
curl -s http://127.0.0.1:11434/api/tags
```

### 5. Set up PostgreSQL and Redis

The easiest path is Docker because the repo already has the right defaults in `.env.example`.

Start PostgreSQL and Redis:

```bash
docker compose up -d postgres redis
```

That matches the default `.env` values:

- `DATABASE_URL=postgresql://nora:nora_dev_password@localhost:55432/nora_dev`
- `TEST_DATABASE_URL=postgresql://nora:nora_dev_password@localhost:55432/nora_test`
- `REDIS_URL=redis://localhost:6379/0`

If you are not using Docker, install PostgreSQL locally and then update:

- `DATABASE_URL`
- `TEST_DATABASE_URL`
- `REDIS_URL`

After PostgreSQL is available, push the API schema:

```bash
pnpm --dir services/api db:push
```

### 6. Fill in the important `.env` values

For a first local run, the defaults are mostly fine. Review these keys:

```txt
DATABASE_URL
TEST_DATABASE_URL
REDIS_URL
NORA_LOCAL_LLM_BASE_URL
NORA_LOCAL_LLM_MODEL
NORA_EDGE_AI_SAFETY_URL
NORA_API_BASE_URL
NORA_API_GRAPHQL_URL
NORA_DEVICE_ID
NORA_DEVICE_SERIAL_NUMBER
NORA_WARD_ID
NORA_ROOM_ID
NORA_BED_ID
NORA_OPERATOR_BEARER_TOKEN
```

For a simple local setup:

- keep the database and Redis defaults if you are using Docker
- keep `NORA_LOCAL_LLM_BASE_URL=http://127.0.0.1:11434`
- keep `NORA_LOCAL_LLM_MODEL=gemma4:e4b`
- keep the default bedside device assignment unless you want a separate ward or bed

### 7. Create the nurse dashboard operator token

The nurse dashboard live mode needs `NORA_OPERATOR_BEARER_TOKEN`.

Run:

```bash
set -a
source .env
set +a
pnpm --dir services/api token:operator nurse NORA-DEMO WARD-A
```

Copy the printed token into `.env`:

```txt
NORA_OPERATOR_BEARER_TOKEN=<paste-token-here>
```

If you changed the ward in `.env`, mint the token for that same ward.

### 8. Quick preflight checks

```bash
pnpm contracts:validate
pnpm test:api
pnpm test:workflow
pnpm safety:test
```

## Part 2: Run the Local Stack

Open a separate terminal for each long-running process.

Before most commands below:

```bash
cd /Users/hantianyu/nora
set -a
source .env
set +a
```

### Terminal 1: Ollama

```bash
ollama serve
```

Leave this terminal open. If Ollama is already running from the desktop app or another shell, keep using the existing process.

### Terminal 2: Edge AI safety service

```bash
cd /Users/hantianyu/nora
set -a
source .env
set +a
pnpm safety:serve
```

### Terminal 3: API

```bash
cd /Users/hantianyu/nora
set -a
source .env
set +a
pnpm dev:api
```

### Terminal 4: Bedside UI

```bash
cd /Users/hantianyu/nora
set -a
source .env
set +a
pnpm dev:bedside
```

### Terminal 5: Nurse dashboard

```bash
cd /Users/hantianyu/nora
set -a
source .env
set +a
pnpm dev:nurse
```

The nurse dashboard default view is intentionally lean: location, patient, request, translation when needed, received time, status, assignment, and emergency flag. Category, internal zone, recommended action, and safety/model detail are hidden behind clinical detail mode.

### Optional: Admin console

```bash
cd /Users/hantianyu/nora
set -a
source .env
set +a
pnpm dev:admin
```

### Optional: run the workflow service directly

Most local bedside flows can be exercised through the API path above, but if you are working on the workflow service itself you can also run:

```bash
cd /Users/hantianyu/nora
set -a
source .env
set +a
pnpm dev:workflow
```

### Optional: demo-only surfaces

If you want the scripted demo path instead of the live local stack:

Terminal 1:

```bash
cd /Users/hantianyu/nora
set -a
source .env
set +a
pnpm demo:global
```

Terminal 2:

```bash
cd /Users/hantianyu/nora
set -a
source .env
set +a
pnpm demo:surfaces
```

## Local URLs

- bedside UI: `http://127.0.0.1:3000`
- nurse dashboard: `http://127.0.0.1:3001`
- admin console: `http://127.0.0.1:3002`
- API health: `http://127.0.0.1:4000/health`
- safety health: `http://127.0.0.1:4020/health`
- Ollama tags: `http://127.0.0.1:11434/api/tags`

## Health Checks

```bash
curl -s http://127.0.0.1:11434/api/tags
curl -s http://127.0.0.1:4020/health
curl -s http://127.0.0.1:4000/health
curl -s http://127.0.0.1:3000/api/health
curl -s http://127.0.0.1:3001/api/health
```

## How To Kill Already Running Servers

Check which ports are occupied:

```bash
lsof -nP -iTCP:11434 -iTCP:4020 -iTCP:4000 -iTCP:3000 -iTCP:3001 -iTCP:3002 -sTCP:LISTEN
```

Stop each service cleanly. Run only the lines for ports that are actually occupied:

```bash
kill $(lsof -tiTCP:11434 -sTCP:LISTEN)
kill $(lsof -tiTCP:4020 -sTCP:LISTEN)
kill $(lsof -tiTCP:4000 -sTCP:LISTEN)
kill $(lsof -tiTCP:3000 -sTCP:LISTEN)
kill $(lsof -tiTCP:3001 -sTCP:LISTEN)
kill $(lsof -tiTCP:3002 -sTCP:LISTEN)
```

If one refuses to stop, force it:

```bash
kill -9 $(lsof -tiTCP:11434 -sTCP:LISTEN)
kill -9 $(lsof -tiTCP:4020 -sTCP:LISTEN)
kill -9 $(lsof -tiTCP:4000 -sTCP:LISTEN)
kill -9 $(lsof -tiTCP:3000 -sTCP:LISTEN)
kill -9 $(lsof -tiTCP:3001 -sTCP:LISTEN)
kill -9 $(lsof -tiTCP:3002 -sTCP:LISTEN)
```

## Recommended Order For A Clean Restart

1. stop bedside, nurse dashboard, admin console, API, safety, and Ollama
2. start Ollama
3. start the safety service
4. start the API
5. start bedside UI
6. start nurse dashboard
7. start admin console only if you need it

## If Something Still Looks Wrong

Run these first:

```bash
pnpm contracts:validate
pnpm test:api
pnpm test:workflow
pnpm safety:test
pnpm ci:typecheck
```

Then check:

- `.env`
- PostgreSQL availability
- Ollama availability
- operator token value
- the bedside device ward/room/bed values
