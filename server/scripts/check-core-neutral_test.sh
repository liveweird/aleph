#!/bin/sh
# What check-core-neutral.sh catches and what it leaves alone, on sample lines in a throwaway
# workspace whose plugins have short and long names.
set -eu
script=$(cd "$(dirname "$0")" && pwd)/check-core-neutral.sh
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/pkg/aleph/core" "$work/pkg/aleph/plugins" "$work/pkg/aleph/query" "$work/apps/aleph-worker"
: > "$work/pkg/aleph/plugins/join.blood"
: > "$work/pkg/aleph/plugins/toolbox.blood"
for name in c go jvm kotlin typescript; do mkdir -p "$work/pkg/aleph/lang/$name"; done
for name in ktor microprofile settings spring; do mkdir -p "$work/pkg/aleph/framework/$name"; done
echo '        file_extensions: [".c", ".h"],' > "$work/pkg/aleph/lang/c/manifest.blood"
echo '        file_extensions: [".kt"],' > "$work/pkg/aleph/lang/kotlin/manifest.blood"
echo '        id: "rust", file_extensions: [".rs"],' > "$work/pkg/aleph/plugins/fixture_tests.blood"
echo '        file_extensions: [".properties"],' > "$work/pkg/aleph/lang/go/manifest.blood"

failures=0
# expect_in file hit|miss 'a line of it'
expect_in() {
    printf '%s\n' "$3" > "$work/$1"
    status=0
    sh "$script" "$work" > /dev/null 2>&1 || status=$?
    case "$2:$status" in
        hit:1 | miss:0) ;;
        *) printf 'core check: expected a %s, got status %s for %s: %s\n' "$2" "$status" "$1" "$3" >&2; failures=1 ;;
    esac
    : > "$work/$1"
}
# expect hit|miss 'a line of the core'
expect() { expect_in pkg/aleph/core/sample.blood "$1" "$2"; }

expect hit '/// Such as a Kotlin package.'
expect hit 'pub struct KotlinFile {}'
expect hit 'fn isJava() -> bool'
expect hit 'if role is .JvmPackage {}'
expect hit 'let id = "kotlin.package"'
expect hit 'let id = "gradle_module"'
expect hit 'let javaKinds = 1'
expect hit 'struct JVMName {}'
expect hit '/// What Lombok writes.'
expect hit 'pub struct MicroProfileKeys {}'
expect hit '/// TypeScript has these too.'
expect hit 'fn isTypeScript() -> bool'
expect hit '/// Files such as `Main.kt`.'
expect hit 'let pattern = "*.rs"'
expect hit 'let id = "c.file"'
expect hit 'let id = "go"'
expect hit '/// The kind `go.file`.'
expect hit 'let header = ".h"'
expect hit 'let name = "application.properties"'
expect hit '/// Such as `gradle.properties`.'

expect miss '/// Never trust the input.'
expect miss 'for c in k.contained_in {'
expect miss 'let go = true // and go on'
expect miss 'let found = x.c + y.h'
expect hit '/// A route of Ktor.'
expect hit '/// What Spring binds.'

expect miss 'let springboard = 1'
expect miss 'let settings = 1'
expect miss '/// A rusty value.'
expect miss 'let name = "build.kts"'
expect miss 'pub contained_in: Vec<str>,'
expect miss 'let visibility = element.properties.visibility'
expect miss 'properties: declaration.properties, origin,'
expect miss 'check(label, e.properties)'

expect_in apps/aleph-worker/sample.blood hit 'let id = "kotlin.package"'
expect_in pkg/aleph/query/sample.blood hit '/// Such as `kotlin.class`.'
expect_in pkg/aleph/query/sample_tests.blood miss 'let id = "kotlin.class"'
expect_in pkg/aleph/plugins/join.blood hit '/// Such as a Gradle module.'
expect_in pkg/aleph/plugins/toolbox.blood hit 'if isKotlin() {}'
expect_in apps/aleph-worker/sample_tests.blood miss 'let id = "kotlin.package"'
expect_in pkg/aleph/plugins/registry.blood miss 'let id = "kotlin"'

[ "$failures" -eq 0 ] || exit 1
echo 'ok: the core check catches and passes its sample lines'
