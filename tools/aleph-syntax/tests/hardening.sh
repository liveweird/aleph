#!/bin/sh
# What the build does to the binary that ships: hardening.sh PARSER
# Some of it shows in the file's headers and symbols. The rest shows only in the code the compiler
# writes, so the build records each compile's command line in the binary, and every one is checked.
set -eu
parser=$1
checks=0

fail() {
    echo "FAIL (hardening): $*" >&2
    exit 1
}
ok() { checks=$((checks + 1)); }
# has WHAT PATTERN TEXT
has() {
    printf '%s\n' "$3" | grep -q -e "$2" || fail "$1"
    ok
}

has "not a position-independent executable" 'DYN (Position-Independent' "$(readelf -h "$parser")"
segments=$(readelf -lW "$parser")
has "no read-only relocations" 'GNU_RELRO' "$segments"
has "the stack is executable, or says nothing" 'GNU_STACK.* RW  ' "$segments"
has "symbols are resolved late" 'BIND_NOW' "$(readelf -dW "$parser")"
symbols=$(readelf --dyn-syms -W "$parser")
has "no stack canary" ' __stack_chk_fail' "$symbols"
has "no checked C library calls" ' __[a-z]*printf_chk' "$symbols"

case $(uname -m) in
    x86_64) branch=-fcf-protection=full ;;
    aarch64) branch=-mbranch-protection=standard ;;
    *) fail "unknown architecture" ;;
esac
compiles=$(readelf -p .GCC.command.line "$parser" | grep 'clang')
# tree-sitter, the grammar's files and the seven of ours. A grammar has a parser and, all but Java's, a
# scanner. A program with no grammar is five files of ours alone.
case $(basename "$parser") in
    parse-properties) want=5 ;;
    parse-java) want=9 ;;
    *) want=10 ;;
esac
[ "$(printf '%s\n' "$compiles" | wc -l | tr -d ' ')" = "$want" ] || fail "want $want recorded compiles: $compiles"
ok
# The record writes `-D NAME` in two words.
for flag in '-D _FORTIFY_SOURCE=3' -fPIE -fstack-protector-strong -fstack-clash-protection -ftrivial-auto-var-init=zero \
    -fno-delete-null-pointer-checks -fno-strict-overflow "$branch"; do
    without=$(printf '%s\n' "$compiles" | grep -v -e " $flag " || true)
    [ -z "$without" ] || fail "compiled without $flag: $(printf '%s' "$without" | head -c 300)"
    ok
done

echo "ok (hardening): $checks checks"
