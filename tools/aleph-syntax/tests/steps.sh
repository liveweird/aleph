#!/bin/sh
# A step of the sandbox that cannot be taken ends the parser with exit 3, and nothing is parsed:
# steps.sh PARSER REFUSE present|absent
# With `present` every check must hold. With `absent` the parser is built without a sandbox and every
# check must fail, which proves that each one notices.
set -eu
parser=$1
refuse=$2
want=$3
work=$(mktemp -d)
checks=0

# $1: the step refused, the rest: what the parser is asked to do.
given_up() {
    step=$1
    shift
    code=0
    "$refuse" "$step" "$parser" "$@" > "$work/out" 2> "$work/err" || code=$?
    closed=1
    [ "$code" = 3 ] && [ ! -s "$work/out" ] && grep -q 'the sandbox cannot' "$work/err" && closed=0
    if [ "$want" = present ] && [ $closed != 0 ]; then
        echo "FAIL (steps present): without $step it goes on: exit $code, $(wc -c < "$work/out") bytes written" >&2
        exit 1
    fi
    if [ "$want" = absent ] && [ $closed = 0 ]; then
        echo "FAIL (steps absent): without $step it still gives up without a sandbox" >&2
        exit 1
    fi
    checks=$((checks + 1))
}

printf 'val x = 1\n' > "$work/small"
for step in descriptors limits core-dumps new-privileges filter; do
    given_up "$step" --file "$work/small"
done
# Core dumps are off before any file is read: with that refused, a list that is not there is not missed.
given_up core-dumps --files-from "$work/missing"

echo "ok (steps $want): $checks checks"
