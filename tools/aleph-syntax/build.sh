#!/bin/sh
# Compiles the parser. Runs inside a container that has the toolchain image's clang.
#   sh build.sh vendor MODE SOURCES OUT   the fetched sources, into OUT/obj
#   sh build.sh tool MODE SOURCES OUT     our sources, linked with them into OUT/parse-LANGUAGE, one for each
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
# Each language with a grammar: its name, which is also that of our binding and of the program, its pin, and where its
# generated parser is. TypeScript has two grammars, because `<T>x` is a cast in one and JSX in the other.
# A grammar with no scanner of its own, as Java's, is its parser alone.
languages='java tree-sitter-java tree-sitter-java/src
kotlin tree-sitter-kotlin tree-sitter-kotlin/src
typescript tree-sitter-typescript tree-sitter-typescript/typescript/src
tsx tree-sitter-typescript tree-sitter-typescript/tsx/src
yaml tree-sitter-yaml tree-sitter-yaml/src'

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
        # parser.c is one large table and switches the optimizer off for itself. The grammars do not
        # depend on each other, so they compile side by side.
        pids=
        while read -r name _pin src; do
            $CC $common $theirs -I"$sources/$src" -c "$sources/$src/parser.c" -o "$obj/$name-parser.o" < /dev/null &
            pids="$pids $!"
            if [ -f "$sources/$src/scanner.c" ]; then
                $CC $common $theirs -I"$sources/$src" -c "$sources/$src/scanner.c" -o "$obj/$name-scanner.o" < /dev/null &
                pids="$pids $!"
            fi
        done <<LANGUAGES
$languages
LANGUAGES
        for pid in $pids; do wait "$pid"; done
        ;;
    tool)
        ours='-Wall -Wextra -Wpedantic -Wformat=2 -Wconversion -Wsign-conversion -Wshadow -Wstrict-prototypes -Wmissing-prototypes
            -Wvla -Wimplicit-fallthrough -Wcast-qual -Wundef'
        # The version names the emitter and both pins, so any change to them shows in every stream.
        emitter=$(cat "$here/VERSION")
        library=$(awk '$1 == "tree-sitter" { print $4 }' "$here/sources.pins")
        compile() {
            # -isystem: the upstream header does not pass our warnings and is not ours to fix.
            $CC $common $ours -isystem "$sources/tree-sitter/lib/include" -DTOOL_VERSION="\"$1\"" \
                -c "$here/$2.c" -o "$obj/$3.o" < /dev/null
        }
        for name in input parse stream tree sandbox; do compile "$emitter" $name $name; done
        while read -r name pin src; do
            grammar=$(awk -v pin="$pin" '$1 == pin { print substr($3, 1, 12) }' "$here/sources.pins")
            compile "$emitter+tree-sitter.$library+$name.$grammar" main "$name-main"
            compile "$emitter" "$name" "$name"
            scanner=
            [ -f "$sources/$src/scanner.c" ] && scanner=$obj/$name-scanner.o
            $CC $common -pie -Wl,-z,relro,-z,now,-z,noexecstack "$obj/$name-main.o" "$obj/input.o" "$obj/parse.o" \
                "$obj/stream.o" "$obj/tree.o" "$obj/$name.o" "$obj/sandbox.o" "$obj/lib.o" "$obj/$name-parser.o" \
                ${scanner:+"$scanner"} -o "$out/parse-$name" < /dev/null
        done <<LANGUAGES
$languages
LANGUAGES
        # A format that our own code reads: no grammar and nothing of tree-sitter, so our version alone names it.
        compile "$emitter" main properties-main
        compile "$emitter" properties properties
        $CC $common -pie -Wl,-z,relro,-z,now,-z,noexecstack "$obj/properties-main.o" "$obj/input.o" "$obj/stream.o" \
            "$obj/properties.o" "$obj/sandbox.o" -o "$out/parse-properties"
        # The licence texts travel with the program.
        mkdir -p "$out/licenses"
        cp "$sources/tree-sitter/LICENSE" "$out/licenses/tree-sitter.txt"
        cp "$sources/tree-sitter/lib/src/unicode/LICENSE" "$out/licenses/tree-sitter-unicode.txt"
        for pin in tree-sitter-java tree-sitter-kotlin tree-sitter-typescript tree-sitter-yaml; do cp "$sources/$pin/LICENSE" "$out/licenses/$pin.txt"; done
        ;;
    *) echo "unknown step: $step" >&2; exit 2 ;;
esac
