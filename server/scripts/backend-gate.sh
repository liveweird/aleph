#!/bin/sh
# Every back-end gate in one container, because starting a container per gate costs more than the
# gates do. The Makefile's single targets run the same commands.
set -eu
step() { printf '\n== %s\n' "$1"; shift; "$@"; }
step fetch blood pkg fetch
step check blood check
step lint sh scripts/lint.sh
step check-tests sh scripts/check-test-siblings.sh
step test blood test --skip-tag db --timeout 120
step build blood build aleph_api.main -o /work/build/bin/aleph-api
step build blood build aleph_worker.main -o /work/build/bin/aleph-worker
