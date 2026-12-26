#!/bin/sh
# Blood has no line-coverage tool, so this is one of the stand-ins for a coverage gate: every
# source file needs a sibling `<name>_tests.blood`. Manifests are exempt.
set -eu
missing=$(find apps pkg -name '*.blood' ! -name '*_tests.blood' ! -name package.blood ! -path '*/.blood/*' 2>/dev/null |
    while IFS= read -r f; do [ -f "${f%.blood}_tests.blood" ] || echo "$f"; done)
[ -z "$missing" ] || { printf 'no sibling test file for:\n%s\n' "$missing" >&2; exit 1; }
echo 'ok: every source file has a sibling test file'
