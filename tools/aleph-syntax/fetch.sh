#!/bin/sh
# Fetches the pinned parser sources into $1 and verifies them. Only the files in sources.sha256
# reach $1, so an unverified file cannot be compiled. Runs inside the image build.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
target=$1
checkouts=$(mktemp -d)
trap 'rm -rf "$checkouts"' EXIT

grep -Ev '^(#|$)' "$here/sources.pins" | while read -r name repository commit _release; do
    git init -q "$checkouts/$name"
    git -C "$checkouts/$name" fetch -q --depth 1 "https://github.com/$repository.git" "$commit"
    git -C "$checkouts/$name" -c advice.detachedHead=false checkout -q FETCH_HEAD
done

mkdir -p "$target"
grep -Ev '^(#|$)' "$here/sources.sha256" | while read -r _hash path; do
    # A symbolic link would be copied as what it points to, which the hash below still checks.
    mkdir -p "$target/$(dirname "$path")"
    cp "$checkouts/$path" "$target/$path"
done
cd "$target"
grep -Ev '^(#|$)' "$here/sources.sha256" | sha256sum --check --strict --quiet -
