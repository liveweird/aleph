#!/bin/sh
# The core knows no platform, language or framework: everything about one is data in its plugin.
# This fails when a file of the core names one. The names are the directories under pkg/aleph/lang
# and a few that have no package yet, together with every file extension a manifest or a fixture
# claims on one line. check-core-neutral_test.sh shows what is caught and what is not.
#
# Usage: check-core-neutral.sh [workspace directory]
set -eu
cd "${1:-.}"
[ -d pkg/aleph/core ] && [ -d pkg/aleph/lang ] && [ -d pkg/aleph/plugins ] ||
    { echo 'core check: no core and plugins here' >&2; exit 2; }

# Lines of input, escaped and joined into one regular-expression alternation.
alternation() { sed 's/[][\.*^$+?(){}|-]/\\&/g' | paste -s -d'|' -; }

names=$( { printf '%s\n' java quarkus rust spring gradle maven; ls pkg/aleph/lang; } | sort -u)
extensions=$(grep -rh 'file_extensions:' pkg/aleph/lang pkg/aleph/plugins | grep -oE '"\.[^"]+"' | tr -d '".' | sort -u)

# A name of three letters or more is found in any casing, also as one word of a longer identifier:
# after anything but a letter, or where camelCase or PascalCase starts a new word, and not running
# on in lower case.
word_start='(?:(?<![A-Za-z])|(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z]))'
pattern="$word_start(?i:$(printf '%s\n' "$names" | grep -E '^.{3,}$' | alternation))(?![a-z])"

# A shorter name is also an ordinary variable or word, so only a string or a kind id counts.
short=$(printf '%s\n' "$names" | grep -E '^.{1,2}$' | alternation)
[ -z "$short" ] || pattern="$pattern|\"(?:$short)[\"./]|\`(?:$short)\\.[a-z_]"

long=$(printf '%s\n' "$extensions" | grep -E '^.{2,}$' | alternation)
[ -z "$long" ] || pattern="$pattern|\\.(?:$long)(?![A-Za-z0-9_])"
# `x.c` is a field, so a one-letter extension counts after a quote, a backtick or a star.
single=$(printf '%s\n' "$extensions" | grep -E '^.$' | alternation)
[ -z "$single" ] || pattern="$pattern|(?<=[\"\`*])\\.(?:$single)(?![A-Za-z0-9_])"

status=0
grep -rnP --exclude-dir=.blood -- "$pattern" pkg/aleph/core || status=$?
case $status in
    0) echo 'core check: the core names a plugin' >&2; exit 1 ;;
    1) echo 'ok: the core names no plugin' ;;
    *) echo 'core check: the search failed' >&2; exit 2 ;;
esac
