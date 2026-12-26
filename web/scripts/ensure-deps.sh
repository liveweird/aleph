#!/bin/sh
# Installs the locked dependencies unless the volume already holds exactly this lockfile, so a gate
# works on a clean checkout without paying for `npm ci` on every run. `--force` always reinstalls.
set -eu
cd "$(dirname "$0")/.."
installed=node_modules/.installed-lock.json
if [ "${1:-}" = --force ] || ! cmp -s package-lock.json "$installed"; then
  npm ci --legacy-peer-deps
  cp package-lock.json "$installed"
fi
