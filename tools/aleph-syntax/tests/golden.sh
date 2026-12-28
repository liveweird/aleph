#!/bin/sh
# The golden streams of the corpus: golden.sh check|write PARSER TESTS_DIR
# golden/header.syntax is the part every stream starts with, through the R line, and
# golden/<name>.syntax is the rest for corpus/<name>.<ending>, so the two concatenated are a whole stream.
set -eu
action=$1
parser=$2
tests=$3
golden=$tests/golden
work=$(mktemp -d)
mkdir "$work/golden"

for file in "$tests"/corpus/*; do
    name=$(basename "$file")
    name=${name%.*}
    # Two files that differ in their ending alone would share one stream, and one would go unchecked.
    if [ "$name" = header ] || [ -e "$work/golden/$name.syntax" ]; then
        echo "the corpus has another file named $name" >&2
        exit 1
    fi
    "$parser" --file "$file" > "$work/stream"
    sed '/^R$/q' "$work/stream" > "$work/golden/header.syntax"
    sed '1,/^R$/d' "$work/stream" > "$work/golden/$name.syntax"
done

case $action in
    check)
        if ! diff -r "$golden" "$work/golden" > "$work/diff"; then
            head -40 "$work/diff" >&2
            echo 'the golden streams differ from what the parser writes: make corpus, then review' >&2
            exit 1
        fi
        ;;
    write)
        for old in "$golden"/*.syntax; do
            [ -f "$work/golden/$(basename "$old")" ] || rm -f -- "$old"
        done
        cp "$work/golden"/*.syntax "$golden"/
        ;;
    *) echo "unknown action: $action" >&2; exit 2 ;;
esac
