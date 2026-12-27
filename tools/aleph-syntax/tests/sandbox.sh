#!/bin/sh
# What the sandbox takes away: sandbox.sh PROBE PARSER REFUSE present|absent
# With `present` every check must hold. With `absent` the probe and the parser are built without a
# sandbox and every check must fail, which proves that each one notices.
set -eu
probe=$1
parser=$2
refuse=$3
want=$4
work=$(mktemp -d)
checks=0

fail() {
    echo "FAIL (sandbox $want): $*" >&2
    exit 1
}
# $1: what was checked, $2: 0 when the protection was seen to work, anything else when not.
verdict() {
    if [ "$want" = present ]; then
        [ "$2" = 0 ] || fail "$1: ${3:-not protected}"
    else
        [ "$2" != 0 ] || fail "$1: still passes without a sandbox"
    fi
    checks=$((checks + 1))
}
# The exit status of a probe; the braces keep the shell's own report of a signal out of the output.
probed() {
    code=0
    { timeout -s KILL "${2:-20}" "$probe" "$1" < /dev/null > "$work/out" 2> "$work/err" || code=$?; } 2> /dev/null
}
holds() { if "$@"; then echo 0; else echo 1; fi; }

# ── calls that must end the process with SIGSYS (159) ──────────────────────────
forbidden='open socket exec fork ptrace clone3 io_uring kill tgkill write-stdin mmap-executable mmap-shared mmap-growing
    mprotect rlimit-other rlimit-process'
[ "$(uname -m)" = x86_64 ] && forbidden="$forbidden x32 int80"
for call in $forbidden; do
    probed "$call"
    verdict "$call is stopped" "$(holds [ "$code" = 159 ])" "exit $code"
    # Without the sandbox the five that matter most must really work here, or stopping them shows nothing.
    case "$want $call" in
        'absent open' | 'absent socket' | 'absent exec' | 'absent fork' | 'absent ptrace')
            [ "$code" = 10 ] || fail "$call does not work without the sandbox either: exit $code"
            ;;
    esac
done
# Processor time runs out by SIGXCPU (152), whatever the starting process did with that signal.
trap '' XCPU
probed cpu 15
trap - XCPU
verdict "processor time is limited" "$(holds [ "$code" = 152 ])" "exit $code"

# The controls hold with a sandbox or without one, so they run only with it: what is allowed works,
# and a fault in the parser still ends as SIGABRT (134), not as a call the filter refused.
if [ "$want" = present ]; then
    probed write
    { [ "$code" = 0 ] && [ "$(cat "$work/out")" = ok ]; } || fail "writing: exit $code"
    checks=$((checks + 1))
    probed too-much
    [ "$code" = 11 ] || fail "an allocation over the memory limit: want it to fail, got exit $code"
    checks=$((checks + 1))
    for how in abort assert heap stack; do
        probed "$how"
        [ "$code" = 134 ] || fail "$how: want SIGABRT, got exit $code: $(cat "$work/err")"
        checks=$((checks + 1))
    done
fi

# ── the parser itself, seen from outside while it parses ───────────────────────
awk 'BEGIN { for (i = 0; i < 1000000; i++) printf "%s", "$" }' > "$work/slow.kt"
mkfifo "$work/descriptor"
# Its reader sees the end of the pipe only when every writer has closed it.
(
    cat "$work/descriptor" > /dev/null
    : > "$work/closed"
) &
"$parser" --file "$work/slow.kt" --timeout-ms 20000 > "$work/out" 9> "$work/descriptor" &
pid=$!
waited=0
until grep -q '^F' "$work/out" 2> /dev/null; do
    waited=$((waited + 1))
    [ $waited -lt 100 ] || fail "the parser did not start"
    sleep 0.1
done
sleep 1
kill -0 $pid || fail "the parser ended too soon to be looked at"
field() { awk -v name="$1:" '$1 == name { print $2 }' "$2"; }
filters=$(field Seccomp_filters /proc/self/status)
verdict "a filter is installed" "$(holds [ "$(field Seccomp_filters /proc/$pid/status)" = $((filters + 1)) ])"
verdict "the inherited descriptor is closed" "$(holds [ -e "$work/closed" ])"
limit() { awk -v name="$1" 'index($0, name) == 1 { sub(name, ""); print $1, $2 }' "/proc/$pid/limits"; }
verdict "no core file" "$(holds [ "$(limit 'Max core file size')" = '0 0' ])" "$(limit 'Max core file size')"
verdict "no new processes" "$(holds [ "$(limit 'Max processes')" = '0 0' ])" "$(limit 'Max processes')"
# 512 MiB for parsing, and the million bytes of the file that is held.
verdict "memory is limited" "$(holds [ "$(limit 'Max address space')" = '537870912 537870912' ])" "$(limit 'Max address space')"
# 20 s of time limit and 5 s of grace for the file, after what was used already.
soft=$(limit 'Max cpu time' | cut -d' ' -f1)
bounded=1
case $soft in
    *[!0-9]*) ;;
    *) [ "$soft" -ge 26 ] && [ "$soft" -le 35 ] && bounded=0 ;;
esac
verdict "the file has its share of processor time" $bounded "$soft"
kill -9 $pid
wait 2> /dev/null || true

# ── a step that cannot be taken: exit 3, and nothing is parsed ─────────────────
printf 'val x = 1\n' > "$work/small.kt"
for step in descriptors limits core-dumps new-privileges filter; do
    code=0
    "$refuse" "$step" "$parser" --file "$work/small.kt" > "$work/out" 2> "$work/err" || code=$?
    closed=1
    [ "$code" = 3 ] && [ ! -s "$work/out" ] && grep -q 'the sandbox cannot' "$work/err" && closed=0
    verdict "without $step it gives up" $closed "exit $code, $(wc -c < "$work/out") bytes written"
done

echo "ok (sandbox $want): $checks checks"
