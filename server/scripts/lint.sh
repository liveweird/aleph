#!/bin/sh
# Fails on any lint finding or dead definition. The output is checked as well as the exit code,
# because Blood 0.0.23 does not document which findings change the exit code.
set -eu
sh scripts/check-core-neutral_test.sh
sh scripts/check-core-neutral.sh
out=$(blood lint 2>&1) || { printf '%s\n' "$out"; exit 1; }
printf '%s\n' "$out"
printf '%s\n' "$out" | grep -q '^ok: 0 lint findings$' || { echo 'lint: findings reported' >&2; exit 1; }
dead=$(blood lint --dead 2>&1) || { printf '%s\n' "$dead"; exit 1; }
printf '%s\n' "$dead" | tail -n 3
printf '%s\n' "$dead" | grep -q '^total: 0 dead (0 lines), 0 only tests use it (0 lines)$' || {
    printf '%s\n' "$dead"; echo 'lint: dead code reported' >&2; exit 1; }
