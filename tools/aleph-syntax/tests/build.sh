#!/bin/sh
# The programs only the tests use. Runs in the parser-test stage, after both builds of the parser:
# sh tests/build.sh SOURCES
set -eu
tests=$(cd "$(dirname "$0")" && pwd)
root=$(dirname "$tests")
sources=$1
CC=${CC:-clang-18}
flags="-std=c11 -D_POSIX_C_SOURCE=200809L -D_DEFAULT_SOURCE -O2 -fstack-protector-strong -Wall -Wextra -Werror -I$root
    -isystem $sources/tree-sitter/lib/include"
# The sandbox probes, with the parser's own sandbox object and with none.
$CC $flags "$tests/probe.c" "$root/out/obj/sandbox.o" -o "$root/out/probe"
$CC $flags "$tests/probe.c" "$tests/sandbox_stub.c" -o "$root/out/probe-unsandboxed"
$CC $flags "$tests/refuse.c" -o "$root/out/refuse"
# Both builds of the parser again, without the sandbox.
for build in out asan; do
    link='-pie'
    sanitize=
    [ $build = asan ] && sanitize='-fsanitize=address,undefined'
    $CC $flags $sanitize -fPIE -c "$tests/sandbox_stub.c" -o "$root/$build/obj/sandbox_stub.o"
    obj=$root/$build/obj
    for language in java kotlin typescript tsx yaml; do
        scanner=
        [ -f "$obj/$language-scanner.o" ] && scanner=$obj/$language-scanner.o
        $CC $sanitize $link "$obj/$language-main.o" "$obj/input.o" "$obj/parse.o" "$obj/stream.o" "$obj/tree.o" \
            "$obj/$language.o" "$obj/lib.o" "$obj/$language-parser.o" ${scanner:+"$scanner"} "$obj/sandbox_stub.o" \
            -o "$root/$build/parse-$language-unsandboxed"
    done
    $CC $sanitize $link "$obj/properties-main.o" "$obj/input.o" "$obj/stream.o" "$obj/properties.o" \
        "$obj/sandbox_stub.o" -o "$root/$build/parse-properties-unsandboxed"
done
