#!/bin/sh
# The behaviour of one build of parse-properties: properties.sh PARSER BUILD, BUILD being `release`, `sanitize`
# or `leaks`. It runs in the parser-test container, which is thrown away with what it writes. The arguments and
# the list of files are the code of every parser, which suite.sh checks.
set -eu
parser=$1
build=$2
tests=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
corpus=$tests/properties/corpus
checks=0

fail() {
    echo "FAIL ($build): $*" >&2
    exit 1
}
ok() { checks=$((checks + 1)); }
# Runs the parser, expects success and a well-formed stream; the stream is left in $work/out.
stream() {
    "$parser" "$@" > "$work/out" 2> "$work/err" || fail "exit $? for $*: $(head -c 2000 "$work/err")"
    awk -f "$tests/validate.awk" "$work/out" || fail "invalid stream for $*"
    ok
}
status() { awk -F'\t' -v id="$1" '$1 == "E" && $2 == id { print $3 }' "$work/out"; }
nodes() { awk -F'\t' -v id="$1" '$1 == "E" && $2 == id { print $4 }' "$work/out"; }
expect() {
    got=$(status "$1")
    [ "$got" = "$2" ] || fail "file $1: want $2, got '$got'"
    ok
}
equal() {
    [ "$1" = "$2" ] || fail "$3: want '$2', got '$1'"
    ok
}
# How many nodes of one symbol the last run wrote.
count() {
    awk -F'\t' -v name="$1" '$1 == "S" && $4 == name { id = $2 } $1 == "N" && $3 == id { n++ } END { print n + 0 }' "$work/out"
}
repeat() { awk -v text="$1" -v times="$2" 'BEGIN { for (i = 0; i < times; i++) printf "%s", text }'; }

# ── golden streams ─────────────────────────────────────────────────────────────
sh "$tests/golden.sh" check "$parser" "$tests/properties" || fail "golden streams"
ok
for file in "$tests"/properties/golden/*.syntax; do
    [ "$(basename "$file")" = header.syntax ] && continue
    cat "$tests/properties/golden/header.syntax" "$file" | awk -f "$tests/validate.awk" || fail "invalid golden $file"
    ok
done
for file in "$corpus"/*; do
    stream --file "$file"
    expect 1 ok
done
stream --file "$corpus/empty.properties"
equal "$(nodes 1)" 1 "nodes of an empty file"
stream --file "$corpus/bytes.properties"
LC_ALL=C "$parser" --file "$corpus/bytes.properties" > "$work/c" && cmp -s "$work/out" "$work/c" || fail "the locale changes the stream"
ok
version=$("$parser" --version)
equal "$(head -1 "$work/out" | cut -f5)" "${version#parse-* }" "version of the H line"

# ── no value leaves ────────────────────────────────────────────────────────────
# A stream holds offsets and no text, and a message names neither.
printf 'a.password=canary-one\nb.password: canary-two\\\n    canary-three\ncanary-four\n' > "$work/secret.properties"
stream --file "$work/secret.properties"
! grep -q canary "$work/out" "$work/err" || fail "the text of the file is in an output"
ok
equal "$(count property)" 3 "lines that are a property"
equal "$(count value)" 2 "values"
# No value node reaches into a key node: where one starts, the key before it has ended.
awk -F'\t' '$1 == "S" { name[$2] = $4 } $1 == "N" && name[$3] == "key" { end = $6 }
    $1 == "N" && name[$3] == "value" && $5 < end { exit 1 }' "$work/out" || fail "a value starts inside a key"
ok

# ── limits ─────────────────────────────────────────────────────────────────────
printf 'a.b=1\nc.d=2\n' > "$work/small.properties"
size=$(wc -c < "$work/small.properties" | tr -d ' ')
stream --file "$work/small.properties" --max-bytes "$size"
expect 1 ok
all=$(nodes 1)
equal "$all" 9 "nodes of two properties"
stream --file "$work/small.properties" --max-bytes $((size - 1))
expect 1 too_large
stream --file "$work/small.properties" --max-nodes "$all"
expect 1 ok
stream --file "$work/small.properties" --max-nodes $((all - 1))
expect 1 too_many_nodes
equal "$(grep -c '^N' "$work/out" || true)" 0 "nodes of a file over a limit"
stream --file "$work/small.properties" --max-depth 2
expect 1 ok
stream --file "$work/small.properties" --max-depth 1
expect 1 too_deep
awk 'BEGIN { for (i = 0; i < 1000000; i++) printf "k%d=%d\n", i, i }' > "$work/big.properties"
stream --file "$work/big.properties" --max-bytes 100000000 --max-nodes 100000000 --timeout-ms 1
expect 1 timeout

# ── hostile bytes ──────────────────────────────────────────────────────────────
# A line of a megabyte, a megabyte of joins and a key that is one, with no recursion anywhere.
{ repeat a 500000; printf '='; repeat b 500000; } > "$work/h1.properties"
{ printf 'a='; awk 'BEGIN { for (i = 0; i < 200000; i++) printf "x\\\n" }'; } > "$work/h2.properties"
awk 'BEGIN { for (i = 0; i < 200000; i++) printf "\\\r\n" }' > "$work/h3.properties"
repeat '\' 100001 > "$work/h4.properties"
repeat '=' 100000 > "$work/h5.properties"
printf '\\u12' > "$work/h6.properties"
printf 'a\0\0=\0\n\r\r\n' > "$work/h7.properties"
printf '\357\273' > "$work/h8.properties"
printf '\357\273\277' > "$work/h9.properties"
head -c 65536 "$parser" > "$work/h10.properties"
: > "$work/list"
for i in 1 2 3 4 5 6 7 8 9 10; do printf '%s\t%s\n' "$i" "$work/h$i.properties" >> "$work/list"; done
stream --files-from "$work/list"
for i in 1 2 3 4 5 6 7 8 9 10; do expect "$i" ok; done
# Every corpus file cut off after each of its bytes.
mkdir "$work/cut"
: > "$work/list"
n=0
for file in "$corpus"/*; do
    length=$(wc -c < "$file" | tr -d ' ')
    at=1
    while [ "$at" -lt "$length" ]; do
        n=$((n + 1))
        head -c "$at" "$file" > "$work/cut/$n.properties"
        printf '%s\t%s\n' "$n" "$work/cut/$n.properties" >> "$work/list"
        at=$((at + 1))
    done
done
stream --files-from "$work/list"

echo "ok ($build): $checks checks"
