#!/bin/sh
# Every test of one parser, in the parser-test image (`make test-parser`): run.sh LANGUAGE. The program as
# it ships, what its build did to it, then the same program under AddressSanitizer and
# UndefinedBehaviorSanitizer, and that it gives up where a step of the sandbox fails. With `kotlin` the
# whole sandbox too, whose object is the same in every parser.
# `timeout` must be the GNU one: the Rust one of Ubuntu 26.04 answers 124 for a program it killed and 24,
# not 152, for one that ran out of processor time.
set -eu
tests=$(cd "$(dirname "$0")" && pwd)
root=$(dirname "$tests")
language=$1
export UBSAN_OPTIONS=print_stacktrace=1
# The suite of the grammars asks of nesting, error nodes and scanners, which a format of lines has none of.
suite=$tests/suite.sh
[ "$language" = properties ] && suite=$tests/properties.sh
# Looking for leaks takes ptrace, which the sandbox refuses: the sandboxed run does not look, and a
# second run of the same code without the sandbox does.
sh "$tests/hardening.sh" "$root/out/parse-$language"
ASAN_OPTIONS=detect_leaks=0:abort_on_error=1 sh "$suite" "$root/out/parse-$language" release
ASAN_OPTIONS=detect_leaks=0:abort_on_error=1 sh "$suite" "$root/asan/parse-$language" sanitize
ASAN_OPTIONS=detect_leaks=1:abort_on_error=1 sh "$suite" "$root/asan/parse-$language-unsandboxed" leaks
sh "$tests/steps.sh" "$root/out/parse-$language" "$root/out/refuse" present
sh "$tests/steps.sh" "$root/out/parse-$language-unsandboxed" "$root/out/refuse" absent
[ "$language" = kotlin ] || exit 0
sh "$tests/sandbox.sh" "$root/out/probe" "$root/out/parse-kotlin" "$root/out/refuse" present
sh "$tests/sandbox.sh" "$root/out/probe-unsandboxed" "$root/out/parse-kotlin-unsandboxed" "$root/out/refuse" absent
