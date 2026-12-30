# The one entry point for every command. Everything runs in containers; the host needs only Docker
# and make. CI calls the same targets.
export DEV_UID := $(shell id -u)
TOOLS := docker compose -f docker-compose.tools.yaml
BLOOD := $(TOOLS) run --rm -T blood
NODE := $(TOOLS) run --rm -T node
# The isolated stack for the black-box tests (e2e/compose.e2e.yaml).
E2E := docker compose -p aleph-e2e -f docker-compose.yaml -f e2e/compose.e2e.yaml
# The parser tool's images, built from the Dockerfile's own stages.
PARSER_IMAGE ?= aleph-parser-build
PARSER_TEST_IMAGE ?= aleph-parser-test
# Its tests run under what docker-compose.yaml gives the worker that will run it.
AS_WORKER := --network none --cap-drop ALL --security-opt no-new-privileges:true --read-only --pids-limit 256 \
	--user 10001 --tmpfs /tmp:exec,mode=1777
PARSER_LANGUAGES := java kotlin typescript tsx properties yaml
# Their golden streams, written or compared by a container that sees only the parser's tests and the
# corpora the plugins are tested on.
GOLDEN = docker run --rm --network none --user $(DEV_UID) -v "$(CURDIR)/tools/aleph-syntax/tests:/tests$(1)" \
	-v "$(CURDIR)/server/pkg/aleph/lang/java/testdata:/java$(1)" \
	-v "$(CURDIR)/server/pkg/aleph/lang/kotlin/testdata:/kotlin$(1)" \
	-v "$(CURDIR)/server/pkg/aleph/lang/typescript/testdata:/typescript$(1)" \
	-v "$(CURDIR)/server/pkg/aleph/lang/appsettings/testdata:/appsettings$(1)" $(PARSER_IMAGE) sh -c \
	'for one in java:/tests/java java:/java kotlin:/tests kotlin:/kotlin typescript:/tests/typescript \
		typescript:/typescript/typescript tsx:/tests/tsx tsx:/typescript/tsx properties:/tests/properties \
		properties:/appsettings/properties yaml:/tests/yaml yaml:/appsettings/yaml; do \
		sh /tests/golden.sh $(2) /opt/aleph-syntax/out/parse-$${one%%:*} $${one\#*:} || exit 1; done'
# The data about common libraries that the Kotlin plugin is told, read from the jars pinned in one
# file, and about the JDK that the Java plugin is told, read from the image pinned there. The first
# container downloads what is missing into build/ and has a network; the second writes and has none.
# No gate runs either.
LIBRARY_IMAGE = $(shell awk '$$1 == "image" { print $$2 }' tools/library-data/pins.txt)
LIBRARY_RUN = docker run --rm --user $(DEV_UID) --cap-drop ALL --security-opt no-new-privileges:true \
	--read-only --tmpfs /tmp -v "$(CURDIR)/tools/library-data:/tool:ro" -w /tool
# Docker leaves the empty mount point of the dependency volume in the checkout: remove it and keep
# the exit status of the command before. `rmdir` never removes a directory that has content.
UNMOUNT := status=$$?; rmdir web/node_modules 2>/dev/null; exit $$status
UNMOUNT_E2E := status=$$?; rmdir e2e/node_modules 2>/dev/null; exit $$status

.DEFAULT_GOAL := help
.PHONY: parser-test-image $(PARSER_LANGUAGES:%=test-parser-%) help toolchain fetch lock check lint check-tests test build shell-blood backend-gate gate \
	test-db routes up down logs dev-web image-check \
	web-install contract-gate web-gate gen-api check-routes \
	e2e-up test-contract test-e2e e2e-down e2e-static \
	test-parser parser-image corpus check-corpus library-data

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
	$(BLOOD) blood test --skip-tag db --timeout 120

build: build/bin ## Build the server binaries into build/bin
	$(BLOOD) sh -c 'blood build aleph_api.main -o /work/build/bin/aleph-api && blood build aleph_worker.main -o /work/build/bin/aleph-worker'

shell-blood: build/bin ## Open a shell in the toolchain container
	$(TOOLS) run --rm blood bash

test-db: build/bin ## Run the tests that need PostgreSQL, against a throwaway database
	$(TOOLS) run --rm -T blood-db blood test --tag db --timeout 120; status=$$?; $(TOOLS) rm -sfv testdb; exit $$status

routes: build/bin ## Write the server's route table to build/routes.json (needs `make build`)
	$(BLOOD) sh -c '/work/build/bin/aleph-api routes > /work/build/routes.json'

backend-gate: build/bin ## Every back-end gate
	@$(TOOLS) up -d testdb # it gets ready while the other gates run; test-db removes it
	$(BLOOD) sh scripts/backend-gate.sh || { $(TOOLS) rm -sfv testdb; exit 1; }
	$(MAKE) test-db
	$(MAKE) routes check-routes

web-install: ## Reinstall the locked web dependencies into their volume
	$(NODE) sh scripts/ensure-deps.sh --force; $(UNMOUNT)

contract-gate: ## Lint the OpenAPI spec and check the generated types
	$(NODE) sh scripts/gate.sh contract; $(UNMOUNT)

web-gate: ## Every web gate, in one container
	$(NODE) sh scripts/gate.sh; $(UNMOUNT)

gen-api: ## Regenerate web/src/api/schema.ts from the spec
	$(NODE) sh -c 'sh scripts/ensure-deps.sh && npm run gen:api'; $(UNMOUNT)

check-routes: ## Compare the spec with build/routes.json, the server's route table
	$(NODE) sh -c 'sh scripts/ensure-deps.sh && npm run check:routes'; $(UNMOUNT)

e2e-up: ## Build and start the isolated test stack (publishes no port)
	$(E2E) up -d --build --wait api worker

test-contract: ## Black-box contract tests against the test stack (needs `make e2e-up`)
	$(E2E) run --rm -T --build e2e sh -c 'sh scripts/ensure-deps.sh && npm run test:contract'; $(UNMOUNT_E2E)

test-e2e: ## Browser journeys against the test stack (needs `make e2e-up`; E2E_ARGS goes to Playwright)
	$(E2E) run --rm -T --build e2e sh -c 'sh scripts/ensure-deps.sh && npx playwright test $(E2E_ARGS)'; $(UNMOUNT_E2E)

e2e-static: ## Typecheck e2e, check its scenarios and test its helpers (needs no stack)
	$(E2E) run --rm -T --build e2e-static sh -c 'sh scripts/ensure-deps.sh && npm run typecheck && npm run check:scenarios && npm run test:unit'; $(UNMOUNT_E2E)

e2e-down: ## Remove the test stack and its volumes
	$(E2E) down --volumes --remove-orphans

image-check: ## Build the runtime image and scan its OS packages
	sh scripts/image-check.sh

library-data: ## Rewrite what the plugins are told of common libraries and the JDK, from the pins
	@mkdir -p build/library-data
	$(LIBRARY_RUN) --network bridge -v "$(CURDIR)/build/library-data:/jars" $(LIBRARY_IMAGE) \
		java Generate.java fetch pins.txt /jars
	$(LIBRARY_RUN) --network none -v "$(CURDIR)/build/library-data:/jars:ro" \
		-v "$(CURDIR)/server/pkg/aleph/lang/kotlin/defaults.blood:/in/defaults.blood:ro" \
		-v "$(CURDIR)/server/pkg/aleph/lang/kotlin/libraries.blood:/out/libraries.blood" \
		-v "$(CURDIR)/server/pkg/aleph/lang/jvm/frameworks.blood:/out/frameworks.blood" \
		-v "$(CURDIR)/server/pkg/aleph/lang/java/jdk.blood:/out/jdk.blood" $(LIBRARY_IMAGE) \
		java Generate.java write pins.txt /jars /in/defaults.blood /out/libraries.blood /out/frameworks.blood /out/jdk.blood

# One container for each parser: `make -j3 test-parser` runs them side by side.
test-parser: $(PARSER_LANGUAGES:%=test-parser-%) ## Test the parsers, as built and under AddressSanitizer and UBSan

parser-test-image:
	docker build --target parser-test -t $(PARSER_TEST_IMAGE) .

$(PARSER_LANGUAGES:%=test-parser-%): test-parser-%: parser-test-image
	docker run --rm $(AS_WORKER) $(PARSER_TEST_IMAGE) sh tests/run.sh $*

parser-image:
	docker build --target parser-build -t $(PARSER_IMAGE) .

corpus: parser-image ## Rewrite the parser's golden streams
	$(call GOLDEN,,write)

check-corpus: parser-image ## Fail when a golden stream differs from what the parser writes
	$(call GOLDEN,:ro,check)

gate: backend-gate web-gate e2e-static test-parser check-corpus image-check ## Every gate

up: ## Build and start Aleph on http://127.0.0.1:8098
	GIT_SHA=$$(git rev-parse --short HEAD)$$(git diff --quiet HEAD || echo +dirty) GIT_COMMIT_TIME=$$(git log -1 --format=%cI) \
		docker compose up -d --build --wait

dev-web: ## Vite with hot reload on http://127.0.0.1:5184 (needs `make up`)
	$(TOOLS) run --rm web-dev; $(UNMOUNT)

down: ## Stop Aleph; its database is kept
	docker compose down

logs: ## Follow Aleph's logs
	docker compose logs -f
