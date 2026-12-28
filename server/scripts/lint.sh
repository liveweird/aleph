#!/bin/sh
# Fails on any lint finding or dead definition. The output is checked as well as the exit code,
# because Blood 0.0.23 does not document which findings change the exit code.
set -eu
sh scripts/check-core-neutral_test.sh
sh scripts/check-core-neutral.sh
out=$(blood lint 2>&1) || { printf '%s\n' "$out"; exit 1; }
printf '%s\n' "$out"
printf '%s\n' "$out" | grep -q '^ok: 0 lint findings$' || { echo 'lint: findings reported' >&2; exit 1; }
# Definitions only tests call today, kept as roots, each with who is to call it. Take a name out of
# here when something does, or when it goes.
#   aleph.core.framework_key   the first framework plugin: it is the key of the element one derives.
#   aleph.core.Library.empty   what the next language starts its Library from; the tests of three
#                              packages build one with it today.
#   aleph.query.*              the entry functions of the query language. The `query` command of
#                              aleph-api, the third step of that work
#                              (.claude/docs/query-language.md), is to call them.
# Naming a root replaces Blood's own, so the two programs are named too.
dead=$(blood lint --dead --entry aleph_api.main --entry aleph_worker.main \
    --entry aleph.core.framework_key --entry aleph.core.Library.empty \
    --entry aleph.query.parse --entry aleph.query.check --entry aleph.query.absence --entry aleph.query.measures \
    --entry aleph.query.Vocabulary.new 2>&1) || { printf '%s\n' "$dead"; exit 1; }
printf '%s\n' "$dead" | tail -n 3
printf '%s\n' "$dead" | grep -q '^total: 0 dead (0 lines), 0 only tests use it (0 lines)$' || {
    printf '%s\n' "$dead"; echo 'lint: dead code reported' >&2; exit 1; }
