#!/bin/sh
# Every web gate in one container, because starting a container per gate costs more than the
# gates do. `gate.sh contract` stops after the contract steps.
set -eu
cd "$(dirname "$0")/.."
step() { printf '\n== %s\n' "$1"; shift; "$@"; }
step install sh scripts/ensure-deps.sh
step lint:api npm run lint:api
step check:api npm run check:api
[ "${1:-}" = contract ] && exit 0
step build npm run build
step lint npm run lint
step knip npm run knip
step test:coverage npm run test:coverage
