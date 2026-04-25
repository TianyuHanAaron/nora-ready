.PHONY: infra-config infra-up infra-tools infra-down infra-clean infra-logs infra-ps contracts-validate ci-verify deploy-config-demo deploy-config-pilot deploy-config-edge deploy-check-local local-ollama local-safety local-api local-bedside local-nurse local-token-nurse local-token-ward-manager

infra-config:
	docker compose config

infra-up:
	docker compose up -d postgres redis

infra-tools:
	docker compose --profile tools up -d postgres redis adminer mailpit

infra-down:
	docker compose down

infra-clean:
	docker compose down -v

infra-logs:
	docker compose logs -f

infra-ps:
	docker compose ps

contracts-validate:
	pnpm contracts:validate

ci-verify:
	pnpm ci:verify

deploy-config-demo:
	pnpm deploy:config:demo

deploy-config-pilot:
	pnpm deploy:config:pilot

deploy-config-edge:
	pnpm deploy:config:edge

deploy-check-local:
	pnpm deploy:check:local

local-ollama:
	bash scripts/local/ollama.sh

local-safety:
	bash scripts/local/safety.sh

local-api:
	bash scripts/local/api.sh

local-bedside:
	bash scripts/local/bedside.sh

local-nurse:
	bash scripts/local/nurse-dashboard.sh

local-token-nurse:
	bash scripts/local/mint-operator-token.sh nurse

local-token-ward-manager:
	bash scripts/local/mint-operator-token.sh ward_manager
