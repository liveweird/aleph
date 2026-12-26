# The one entry point for every command. Everything runs in containers; the host needs only Docker
# and make. CI calls the same targets.
export DEV_UID := $(shell id -u)
TOOLS := docker compose -f docker-compose.tools.yaml
BLOOD := $(TOOLS) run --rm -T blood

.DEFAULT_GOAL := help
.PHONY: help toolchain fetch lock check lint check-tests test build shell-blood backend-gate gate

help: ## List the targets
	@grep -hE '^[a-z0-9-]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  %-16s %s\n", $$1, $$2}'

build/bin:
	@mkdir -p build/bin

toolchain: ## Build the Blood toolchain image
	$(TOOLS) build blood

fetch: build/bin ## Download the locked Blood packages
	$(BLOOD) blood pkg fetch

lock: build/bin ## Update server/package.lock after a dependency change
	$(BLOOD) blood pkg lock

check: build/bin ## Type-check the Blood workspace
	$(BLOOD) blood check

lint: build/bin ## Lint, and fail on any finding or dead code
	$(BLOOD) sh scripts/lint.sh

check-tests: build/bin ## Require a sibling test file for every Blood source file
	$(BLOOD) sh scripts/check-test-siblings.sh

test: build/bin ## Run the unit tests
	$(BLOOD) blood test --skip-tag db

build: build/bin ## Build the server binaries into build/bin
	$(BLOOD) blood build aleph_api.main -o /work/build/bin/aleph-api

shell-blood: build/bin ## Open a shell in the toolchain container
	$(TOOLS) run --rm blood bash

backend-gate: build/bin ## Every back-end gate, in one container
	$(BLOOD) sh scripts/backend-gate.sh

gate: backend-gate ## Every gate
