#!/bin/sh
# Compiles the parser. Runs inside a container that has the toolchain image's clang.
#   sh build.sh vendor MODE SOURCES OUT   the fetched sources, into OUT/obj
#   sh build.sh tool MODE SOURCES OUT     our sources, linked with them into OUT/parse-kotlin
# MODE is `release`, or `sanitize` for AddressSanitizer and UndefinedBehaviorSanitizer.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
step=$1
mode=$2
sources=$3
out=$4
CC=${CC:-clang-18}
obj=$out/obj
mkdir -p "$obj"

case $(uname -m) in
    x86_64) branch=-fcf-protection=full ;;
    aarch64) branch=-mbranch-protection=standard ;;
    *) branch= ;;
esac
case $mode in
    release) optimize='-O2 -U_FORTIFY_SOURCE -D_FORTIFY_SOURCE=3' ;;
    sanitize) optimize='-O1 -g -fno-omit-frame-pointer -fsanitize=address,undefined -fno-sanitize-recover=all' ;;
    *) echo "unknown mode: $mode" >&2; exit 2 ;;
esac
# Every object, ours and theirs. The command line is recorded in the binary, for tests/hardening.sh.
common="-frecord-command-line -std=c11 -D_POSIX_C_SOURCE=200809L -D_DEFAULT_SOURCE $optimize $branch -fPIE -fstack-protector-strong \
    -fstack-clash-protection -ftrivial-auto-var-init=zero -fno-delete-null-pointer-checks -fno-strict-overflow \
    -Werror -Wformat -Wformat-security"

case $step in
    vendor)
        # The upstream code is held to the warnings upstream builds it with; ours to many more.
        theirs='-Wall'
        # UBSan's `function` check only: the grammar defines its scanner's constructor as `create()`, and
        # tree-sitter calls it through a `(void)` pointer. The two agree in every ABI.
        [ "$mode" = sanitize ] && theirs="$theirs -fno-sanitize=function"
        $CC $common $theirs -I"$sources/tree-sitter/lib/include" -I"$sources/tree-sitter/lib/src" \
            -c "$sources/tree-sitter/lib/src/lib.c" -o "$obj/lib.o"
        # parser.c is one large table and switches the optimizer off for itself.
        $CC $common $theirs -I"$sources/tree-sitter-kotlin/src" \
            -c "$sources/tree-sitter-kotlin/src/parser.c" -o "$obj/parser.o"
        $CC $common $theirs -I"$sources/tree-sitter-kotlin/src" \
            -c "$sources/tree-sitter-kotlin/src/scanner.c" -o "$obj/scanner.o"
        ;;
    tool)
        ours='-Wall -Wextra -Wpedantic -Wformat=2 -Wconversion -Wsign-conversion -Wshadow -Wstrict-prototypes -Wmissing-prototypes
            -Wvla -Wimplicit-fallthrough -Wcast-qual -Wundef'
        # The version names the emitter and both pins, so any change to them shows in every stream.
        emitter=$(cat "$here/VERSION")
        library=$(awk '$1 == "tree-sitter" { print $4 }' "$here/sources.pins")
        grammar=$(awk '$1 == "tree-sitter-kotlin" { print substr($3, 1, 12) }' "$here/sources.pins")
        version="$emitter+tree-sitter.$library+kotlin.$grammar"
        for name in main input parse stream kotlin sandbox; do
            # -isystem: the upstream header does not pass our warnings and is not ours to fix.
            $CC $common $ours -isystem "$sources/tree-sitter/lib/include" -DTOOL_VERSION="\"$version\"" \
                -c "$here/$name.c" -o "$obj/$name.o"
        done
        $CC $common -pie -Wl,-z,relro,-z,now,-z,noexecstack "$obj/main.o" "$obj/input.o" "$obj/parse.o" \
            "$obj/stream.o" "$obj/kotlin.o" "$obj/sandbox.o" "$obj/lib.o" "$obj/parser.o" "$obj/scanner.o" \
            -o "$out/parse-kotlin"
        # The licence texts travel with the program.
        mkdir -p "$out/licenses"
        cp "$sources/tree-sitter/LICENSE" "$out/licenses/tree-sitter.txt"
        cp "$sources/tree-sitter/lib/src/unicode/LICENSE" "$out/licenses/tree-sitter-unicode.txt"
        cp "$sources/tree-sitter-kotlin/LICENSE" "$out/licenses/tree-sitter-kotlin.txt"
        ;;
    *) echo "unknown step: $step" >&2; exit 2 ;;
esac
