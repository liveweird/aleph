#!/bin/sh
# The core knows no platform, language or framework: everything about one is data in its plugin.
# The worker, the query language, and the parts of `plugins` that only put platforms together and
# name what a platform must answer, know none either. This fails when a file of these names one; the
# tests of all but the core may, since they need a language to run. The names are the directories
# under pkg/aleph/lang and pkg/aleph/framework (but for `settings`, `routes`, `facts`, `wiring`,
# `tables`, `queries` and `repositories` there, the frameworks' shared parts and ordinary words) and a few that have none, together with every
# file extension a manifest or a fixture claims on one line. An extension that is also the name of a field is found only
# where a string or a quoted name ends in it. check-core-neutral_test.sh shows what is caught and what
# is not.
#
# Usage: check-core-neutral.sh [workspace directory]
set -eu
cd "${1:-.}"
between='pkg/aleph/plugins/join.blood pkg/aleph/plugins/toolbox.blood'
[ -d pkg/aleph/core ] && [ -d pkg/aleph/lang ] && [ -d pkg/aleph/framework ] && [ -d pkg/aleph/query ] && [ -d apps/aleph-worker ] &&
    [ -f pkg/aleph/plugins/join.blood ] && [ -f pkg/aleph/plugins/toolbox.blood ] ||
    { echo 'core check: no core and plugins here' >&2; exit 2; }

# Lines of input, escaped and joined into one regular-expression alternation.
alternation() { sed 's/[][\.*^$+?(){}|-]/\\&/g' | paste -s -d'|' -; }

names=$( { printf '%s\n' java quarkus rust gradle maven lombok; ls pkg/aleph/lang; ls pkg/aleph/framework | grep -vxE 'settings|routes|facts|wiring|tables|queries|repositories'; } |
    sort -u)
extensions=$(grep -rh 'file_extensions:' pkg/aleph/lang pkg/aleph/plugins | grep -oE '"\.[^"]+"' | tr -d '".' | sort -u)

# A name of three letters or more is found in any casing, also as one word of a longer identifier:
# after anything but a letter, or where camelCase or PascalCase starts a new word, and not running
# on in lower case.
word_start='(?:(?<![A-Za-z])|(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z]))'
pattern="$word_start(?i:$(printf '%s\n' "$names" | grep -E '^.{3,}$' | alternation))(?![a-z])"

# A shorter name is also an ordinary variable or word, so only a string or a kind id counts.
short=$(printf '%s\n' "$names" | grep -E '^.{1,2}$' | alternation)
[ -z "$short" ] || pattern="$pattern|\"(?:$short)[\"./]|\`(?:$short)\\.[a-z_]"

# `declaration.properties` is a field of a declaration, and no file.
field='properties'
long=$(printf '%s\n' "$extensions" | grep -E '^.{2,}$' | grep -vxE "$field" | alternation)
[ -z "$long" ] || pattern="$pattern|\\.(?:$long)(?![A-Za-z0-9_])"
quoted=$(printf '%s\n' "$extensions" | grep -xE "$field" | alternation)
[ -z "$quoted" ] || pattern="$pattern|\\.(?:$quoted)(?=[\"'\`])"
# `x.c` is a field, so a one-letter extension counts after a quote, a backtick or a star.
single=$(printf '%s\n' "$extensions" | grep -E '^.$' | alternation)
[ -z "$single" ] || pattern="$pattern|(?<=[\"\`*])\\.(?:$single)(?![A-Za-z0-9_])"

# $1 is the exit status of a search.
judge() {
    case $1 in
        0) echo 'core check: the core names a plugin' >&2; exit 1 ;;
        1) ;;
        *) echo 'core check: the search failed' >&2; exit 2 ;;
    esac
}

status=0
grep -rnP --exclude-dir=.blood -- "$pattern" pkg/aleph/core || status=$?
judge "$status"
status=0
grep -rnP --exclude-dir=.blood --exclude='*_tests.blood' -- "$pattern" apps/aleph-worker pkg/aleph/query $between ||
    status=$?
judge "$status"
echo 'ok: the core names no plugin'
