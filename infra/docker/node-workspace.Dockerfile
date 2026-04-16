FROM node:24-alpine AS base

RUN apk add --no-cache bash libc6-compat
RUN corepack enable

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json pyproject.toml ./
COPY .dockerignore ./.dockerignore
COPY .env.example ./.env.example
COPY apps ./apps
COPY services ./services
COPY packages ./packages
COPY device ./device
COPY evals ./evals
COPY infra ./infra
COPY compose.yaml ./compose.yaml

RUN pnpm install --frozen-lockfile

ARG BUILD_COMMAND=""
RUN if [ -n "$BUILD_COMMAND" ]; then sh -lc "$BUILD_COMMAND"; fi

FROM node:24-alpine AS runner

RUN apk add --no-cache bash libc6-compat
RUN corepack enable

WORKDIR /app
ENV NODE_ENV=production

COPY --from=base /app /app

ARG START_COMMAND=""
ENV START_COMMAND="${START_COMMAND}"

CMD ["sh", "-lc", "$START_COMMAND"]
