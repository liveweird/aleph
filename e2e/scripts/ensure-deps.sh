#!/bin/sh
# Installs the locked dependencies unless the volume already holds exactly this lockfile, like
# web/scripts/ensure-deps.sh.
set -eu
cd "$(dirname "$0")/.."
installed=node_modules/.installed-lock.json
if ! cmp -s package-lock.json "$installed"; then
  npm ci
  cp package-lock.json "$installed"
fi
