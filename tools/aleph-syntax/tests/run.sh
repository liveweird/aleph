#!/bin/sh
# Every test of the parser, in the parser-test image (`make test-parser`): the binary that ships,
# on this image's C library (the runtime-check stage of the Dockerfile tries it on the one it ships
# with), what its build did to it, then the same program under AddressSanitizer and
# UndefinedBehaviorSanitizer, then the sandbox.
# `gnutimeout`, not `timeout`: in Ubuntu 26.04 that is the Rust one, which answers 124 for a program it
# killed and 24, not 152, for one that ran out of processor time.
set -eu
tests=$(cd "$(dirname "$0")" && pwd)
root=$(dirname "$tests")
export UBSAN_OPTIONS=print_stacktrace=1
# Looking for leaks takes ptrace, which the sandbox refuses: the sandboxed run does not look, and a
# second run of the same code without the sandbox does.
sh "$tests/hardening.sh" "$root/out/parse-kotlin"
ASAN_OPTIONS=detect_leaks=0:abort_on_error=1 sh "$tests/suite.sh" "$root/out/parse-kotlin" release
ASAN_OPTIONS=detect_leaks=0:abort_on_error=1 sh "$tests/suite.sh" "$root/asan/parse-kotlin" sanitize
ASAN_OPTIONS=detect_leaks=1:abort_on_error=1 sh "$tests/suite.sh" "$root/asan/parse-kotlin-unsandboxed" leaks
sh "$tests/sandbox.sh" "$root/out/probe" "$root/out/parse-kotlin" "$root/out/refuse" present
sh "$tests/sandbox.sh" "$root/out/probe-unsandboxed" "$root/out/parse-kotlin-unsandboxed" "$root/out/refuse" absent
