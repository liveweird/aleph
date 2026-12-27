#!/bin/sh
# What check-core-neutral.sh catches and what it leaves alone, on sample lines in a throwaway
# workspace whose plugins have short and long names.
set -eu
script=$(cd "$(dirname "$0")" && pwd)/check-core-neutral.sh
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/pkg/aleph/core" "$work/pkg/aleph/plugins"
for name in c go jvm kotlin typescript; do mkdir -p "$work/pkg/aleph/lang/$name"; done
echo '        file_extensions: [".c", ".h"],' > "$work/pkg/aleph/lang/c/manifest.blood"
echo '        file_extensions: [".kt"],' > "$work/pkg/aleph/lang/kotlin/manifest.blood"
echo '        id: "rust", file_extensions: [".rs"],' > "$work/pkg/aleph/plugins/fixture_tests.blood"

failures=0
# expect hit|miss 'a line of the core'
expect() {
    printf '%s\n' "$2" > "$work/pkg/aleph/core/sample.blood"
    status=0
    sh "$script" "$work" > /dev/null 2>&1 || status=$?
    case "$1:$status" in
        hit:1 | miss:0) ;;
        *) printf 'core check: expected a %s, got status %s for: %s\n' "$1" "$status" "$2" >&2; failures=1 ;;
    esac
}

expect hit '/// Such as a Kotlin package.'
expect hit 'pub struct KotlinFile {}'
expect hit 'fn isJava() -> bool'
expect hit 'if role is .JvmPackage {}'
expect hit 'let id = "kotlin.package"'
expect hit 'let id = "gradle_module"'
expect hit 'let javaKinds = 1'
expect hit 'struct JVMName {}'
expect hit '/// TypeScript has these too.'
expect hit 'fn isTypeScript() -> bool'
expect hit '/// Files such as `Main.kt`.'
expect hit 'let pattern = "*.rs"'
expect hit 'let id = "c.file"'
expect hit 'let id = "go"'
expect hit '/// The kind `go.file`.'
expect hit 'let header = ".h"'

expect miss '/// Never trust the input.'
expect miss 'for c in k.contained_in {'
expect miss 'let go = true // and go on'
expect miss 'let found = x.c + y.h'
expect miss 'let springboard = 1'
expect miss '/// A rusty value.'
expect miss 'let name = "build.kts"'
expect miss 'pub contained_in: Vec<str>,'

[ "$failures" -eq 0 ] || exit 1
echo 'ok: the core check catches and passes its sample lines'
