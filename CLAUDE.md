# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Aleph is a static code analyzer. It models code elements, the containers that hold them, the typed dependencies between
them, and how all of that changed over the Git history. Kotlin comes first; languages and frameworks are plugins.

**Where to read, by task:**

| Task | Read |
|---|---|
| Processes, vocabulary, adding a language | `.claude/docs/architecture.md` |
| Anything in `server/` (Blood) | `.claude/docs/blood.md` |
| What to work on next | `BACKLOG.md` |

## Hard rules

- **Blood exists only in containers.** Never install or run it on the host. The same goes for npm, Playwright and
  Spectral. The host needs Docker and `make`, nothing else; ask before installing anything on it.
- **All analysis logic is written in Blood.** A ready-made parser is a separate tool that Blood runs as a subprocess and
  that only emits a syntax tree. What the tree means (elements, dependency kinds, metrics) is decided in Blood.
- **The core knows no language.** It knows elements, containers and dependencies. Each language or framework plugin
  declares its own idiomatic kinds as data and maps them to the shared categories.
- **The API never runs an analysis.** A Blood runtime trap ends the whole process, so the worker is a separate one.
- **Every Compose service sets `network_mode`, and nothing creates a Docker network.** The address pools on the
  development machine are often used up. Never prune or edit another project's containers, volumes or networks.
- **Published ports bind to `127.0.0.1` only.** Blood's cryptography is unaudited.

## Commands

Everything goes through `make`; run `make` alone to list the targets. CI calls the same ones.

- Every back-end gate: `make backend-gate` (one container; the single targets are `check`, `lint`, `check-tests`,
  `test`, `build`)
- One test: `make shell-blood`, then `blood test -k 'part of the test name'`
- After changing a dependency: `make lock`, and commit `server/package.lock`

## Layout

- `server/`: the Blood workspace. `apps/` holds the processes, `pkg/` the libraries.
- `web/`: the single-page app (React, Mantine), ported from Toadie.
- `docker/blood/install.sh`: the upstream Blood installer, unmodified. Never edit it.

## Donors

Port, don't reinvent. Toadie (`~/Sources/toadie`) is the main donor for the app shell, graph, filters and query
language; Flow and Lettuce come next. Read them, never edit them.
