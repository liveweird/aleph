#!/bin/sh
# The behaviour of one build of the parser: suite.sh PARSER BUILD, BUILD being `release` or
# `sanitize`. It runs in the parser-test container, which is thrown away with what it writes.
set -eu
parser=$1
build=$2
tests=$(cd "$(dirname "$0")" && pwd)
corpus=$tests/corpus
work=$(mktemp -d)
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
# The E line of one file of the last run: status, nodes or errors.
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
# Expects exit 2, a message, and nothing at all on standard output.
refused() {
    code=0
    "$parser" "$@" > "$work/out" 2> "$work/err" || code=$?
    [ "$code" = 2 ] || fail "$*: want exit 2, got $code"
    [ ! -s "$work/out" ] || fail "$*: wrote a stream"
    [ -s "$work/err" ] || fail "$*: said nothing"
    ok
}
repeat() { awk -v text="$1" -v times="$2" 'BEGIN { for (i = 0; i < times; i++) printf "%s", text }'; }

# ── golden streams ─────────────────────────────────────────────────────────────
sh "$tests/golden.sh" check "$parser" "$tests" || fail "golden streams"
ok
for file in "$tests"/golden/*.syntax; do
    [ "$(basename "$file")" = header.syntax ] && continue
    cat "$tests/golden/header.syntax" "$file" | awk -f "$tests/validate.awk" || fail "invalid golden $file"
    ok
done

# ── what the corpus is meant to show ───────────────────────────────────────────
for file in "$corpus"/*.kt; do
    stream --file "$file"
    case $(basename "$file") in
        errors.kt) expect 1 errors ;;
        *) expect 1 ok ;;
    esac
done
stream --file "$corpus/errors.kt"
equal "$(awk -F'\t' '$1 == "N" && $7 % 2 == 1' "$work/out" | wc -l | tr -d ' ')" 1 "error nodes"
equal "$(awk -F'\t' '$1 == "N" && int($7 / 2) % 2 == 1' "$work/out" | wc -l | tr -d ' ')" 1 "missing nodes"
stream --file "$corpus/empty.kt"
equal "$(nodes 1)" 1 "nodes of an empty file"
# A template on a name that is not ASCII is a template, whatever the environment's locale says.
stream --file "$corpus/unicode.kt"
awk -F'\t' '$1 == "S" && $4 == "interpolated_identifier" { id = $2 } $1 == "N" && $3 == id { n++ } END { exit n != 2 }' \
    "$work/out" || fail "non-ASCII template"
ok
LC_ALL=C "$parser" --file "$corpus/unicode.kt" > "$work/c" && cmp -s "$work/out" "$work/c" || fail "the locale changes the stream"
ok

version=$("$parser" --version)
equal "$(head -1 "$work/out" | cut -f5)" "${version#parse-kotlin }" "version of the H line"
grep -q "$(printf '^S\t65535\t1\tERROR$')" "$work/out" || fail "the error symbol is not listed"
ok
grep -q "$(printf '^S\t[0-9]*\t0\t\\\\\\\\u$')" "$work/out" || fail "a backslash in a name is not escaped"
ok

# ── limits ─────────────────────────────────────────────────────────────────────
printf 'fun add(a: Int, b: Int) = a + b\n' > "$work/small.kt"
size=$(wc -c < "$work/small.kt" | tr -d ' ')
stream --file "$work/small.kt" --max-bytes "$size"
expect 1 ok
count=$(nodes 1)
depth=$(awk -F'\t' '$1 == "N" && $2 > most { most = $2 } END { print most }' "$work/out")
stream --file "$work/small.kt" --max-bytes $((size - 1))
expect 1 too_large
equal "$(awk -F'\t' '$1 == "F" { print $3 }' "$work/out")" "$size" "bytes of a file over the limit"
stream --file "$work/small.kt" --max-nodes "$count"
expect 1 ok
stream --file "$work/small.kt" --max-nodes $((count - 1))
expect 1 too_many_nodes
stream --file "$work/small.kt" --max-depth "$depth"
expect 1 ok
stream --file "$work/small.kt" --max-depth $((depth - 1))
expect 1 too_deep

# Nesting far beyond any call stack: the parser and the walk must not recurse. These ask about depth, so
# they get all the time a slow machine needs.
{ printf 'val x = '; repeat '(' 100000; printf 1; repeat ')' 100000; echo; } > "$work/deep.kt"
stream --file "$work/deep.kt" --timeout-ms 600000
expect 1 too_deep
stream --file "$work/deep.kt" --max-depth 1000000 --timeout-ms 600000
expect 1 ok
{ printf 'fun f() '; repeat '{ ' 50000; repeat '} ' 50000; echo; } > "$work/blocks.kt"
stream --file "$work/blocks.kt" --timeout-ms 600000
expect 1 too_deep
# More open string templates than the scanner can remember.
{ printf 'val s = '; repeat '"${' 3000; repeat '}"' 3000; echo; } > "$work/strings.kt"
stream --file "$work/strings.kt" --max-depth 1000000 --timeout-ms 600000

# A file that would take too long, then one that does not: the limit is per file.
awk 'BEGIN { for (i = 0; i < 15000; i++) printf "fun f%d(a: Int): Int = a + %d * 2\n", i, i }' > "$work/big.kt"
printf '1\t%s\n2\t%s\n' "$work/big.kt" "$work/small.kt" > "$work/list"
stream --files-from "$work/list" --timeout-ms 5
expect 1 timeout
expect 2 ok
# The scanner is quadratic in a run of dollar signs, inside one step of the lexer, where the parser
# asks no one for permission to go on. Without the deadline in the read callback this takes minutes.
repeat '$' 1000000 > "$work/dollars.kt"
gnutimeout -s KILL 30 "$parser" --file "$work/dollars.kt" --timeout-ms 200 > "$work/out" || fail "the time limit did not stop the lexer"
awk -f "$tests/validate.awk" "$work/out" || fail "invalid stream after a timeout inside the lexer"
expect 1 timeout
# The pieces the lexer reads end inside characters of two, three and four bytes, at every offset. The
# deadline may fall on the request the lexer then makes, which must still get text: nothing gives
# nothing to decode, and the parser died of it.
for character in '\303\251' '\343\200\200' '\360\237\230\200'; do
    for lead in '' a ab abc; do
        { printf '%s' "$lead"; awk -v c="$(printf "$character")" 'BEGIN { for (i = 0; i < 30000; i++) printf "%s", c }'; } \
            > "$work/wide.kt"
        for limit in 1 3 9; do stream --file "$work/wide.kt" --timeout-ms "$limit"; done
    done
done
awk 'BEGIN { for (i = 0; i < 200000; i++) printf "\343\200\200" }' > "$work/wide.kt"
stream --file "$work/wide.kt" --timeout-ms 200
expect 1 timeout
# Giving up at many different moments must leave nothing behind for the sanitizers to find.
for text in '@a(' '"${' 'a<' '{' '::'; do
    repeat "$text" 40000 > "$work/broken.kt"
    for limit in 1 2 5 10 20 50; do stream --file "$work/broken.kt" --timeout-ms "$limit"; done
done

# ── many files, and files that cannot be read ──────────────────────────────────
mkdir "$work/directory.kt"
ln -s "$work/small.kt" "$work/link.kt"
mkfifo "$work/pipe.kt"
{
    printf '7\t%s\n' "$work/small.kt"
    printf '8\t%s\n' "$work/absent.kt"
    printf '9\t%s\n' "$work/directory.kt"
    printf '10\t%s\n' "$work/link.kt"
    printf '11\t%s\n' "$work/pipe.kt"
    printf '12\t%s\n' /dev/zero
    printf '18446744073709551615\t%s' "$work/small.kt"
} > "$work/list"
stream --files-from "$work/list"
expect 7 ok
for id in 8 9 10 11 12; do expect "$id" unreadable; done
equal "$(tail -2 "$work/out" | head -1 | cut -f3)" ok "the last line of a list without a newline"
equal "$(grep -c "$work" "$work/out" || true)" 0 "paths in the stream"
: > "$work/list"
stream --files-from "$work/list"

# ── refused input ──────────────────────────────────────────────────────────────
refused
refused --file
refused --file "$work/small.kt" --files-from "$work/list"
refused --file "$work/small.kt" --unknown 1
refused --file "$work/small.kt" --max-bytes 0
refused --file "$work/small.kt" --max-bytes -1
refused --file "$work/small.kt" --max-bytes 999999999999
refused --file "$work/small.kt" --max-depth 1x
refused --file "$work/small.kt" --timeout-ms 18446744073709551616
refused --file "$work/small.kt" --max-memory 0
refused --file "$work/small.kt" --max-memory 68719476737
refused --files-from "$work/absent"
refused --files-from "$work/directory.kt"
for line in 'no tab' "x	$work/small.kt" "	$work/small.kt" '1	' "-1	$work/small.kt" \
    "18446744073709551616	$work/small.kt" ''; do
    printf '1\t%s\n%s\n' "$work/small.kt" "$line" > "$work/list"
    refused --files-from "$work/list"
    grep -q 'line 2' "$work/err" || fail "the message does not name the line: $(cat "$work/err")"
    ! grep -q "$work" "$work/err" || fail "a message names a path"
done

# ── hostile bytes ──────────────────────────────────────────────────────────────
printf 'val a = "unterminated' > "$work/h1.kt"
printf '/* unterminated /* nested' > "$work/h2.kt"
printf 'class A\0B { val x = "\0" /* \0 */ }\0' > "$work/h3.kt"
printf 'val \377\376 = "\300\200 \355\240\200"\n' > "$work/h4.kt"
printf 'val a = 1 // cut \360\237' > "$work/h5.kt"
printf '\357\273\277' > "$work/h6.kt"
printf '\377\376f\0u\0n\0' > "$work/h7.kt"
head -c 65536 "$parser" > "$work/h8.kt"
printf '\357\273' > "$work/h9.kt"
printf '"""${"""${\r\r\r`' > "$work/h10.kt"
: > "$work/list"
for i in 1 2 3 4 5 6 7 8 9 10; do printf '%s\t%s\n' "$i" "$work/h$i.kt" >> "$work/list"; done
stream --files-from "$work/list"
# Every corpus file cut off every few bytes.
mkdir "$work/cut"
: > "$work/list"
n=0
for file in "$corpus"/*.kt; do
    length=$(wc -c < "$file" | tr -d ' ')
    at=1
    while [ "$at" -lt "$length" ]; do
        n=$((n + 1))
        head -c "$at" "$file" > "$work/cut/$n.kt"
        printf '%s\t%s\n' "$n" "$work/cut/$n.kt" >> "$work/list"
        at=$((at + 7))
    done
done
stream --files-from "$work/list"

# ── a crash or a kill names its file ───────────────────────────────────────────
awk 'BEGIN { for (i = 0; i < 200000; i++) printf "fun f%d(a: Int) = a + %d * (a - 1)\n", i, i }' > "$work/huge.kt"
printf '1\t%s\n2\t%s\n' "$work/small.kt" "$work/huge.kt" > "$work/list"
# The last F line without an E line in $work/out, and the E line before it.
names_the_file() {
    equal "$(awk -F'\t' '$1 == "F" { open = $2 } $1 == "E" { open = "" } END { print open }' "$work/out")" 2 "$1"
    equal "$(status 1)" ok "$1: the file before"
}
code=0
gnutimeout -s KILL 1 "$parser" --files-from "$work/list" --max-bytes 20000000 --max-nodes 100000000 \
    --timeout-ms 600000 --max-memory 8589934592 > "$work/out" 2> /dev/null || code=$?
equal "$code" 137 "killed"
names_the_file "after a kill"
# Running out of the memory it may have is a crash like any other: SIGABRT, after the F line. Not
# SIGSYS, whatever the moment, or the sandbox would forbid something the way out needs. The
# sanitizer build has no memory limit.
if [ "$build" = release ]; then
    code=0
    # The braces keep the shell's own "Aborted" out of the test's output.
    { "$parser" --files-from "$work/list" --max-bytes 20000000 --max-nodes 100000000 --timeout-ms 600000 \
        --max-memory $((100 * 1024 * 1024)) > "$work/out" || code=$?; } 2> /dev/null
    equal "$code" 134 "out of memory"
    names_the_file "out of memory"
    for mebibytes in 1 2 3 4 6 8 12 16 24 32 48 64 96 128 192 256; do
        code=0
        { "$parser" --files-from "$work/list" --max-bytes 20000000 --max-nodes 100000000 --timeout-ms 600000 \
            --max-memory $((mebibytes * 1024 * 1024)) > "$work/out" || code=$?; } 2> /dev/null
        [ "$code" = 0 ] || [ "$code" = 134 ] || fail "with $mebibytes MiB: exit $code"
        grep -q '^F' "$work/out" || fail "with $mebibytes MiB: no F line"
        ok
    done
fi

echo "ok ($build): $checks checks"
