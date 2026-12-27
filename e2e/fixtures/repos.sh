#!/bin/sh
# Builds the repositories of the test stack in the folder given, replacing what an earlier run made.
# Runs in the `fixtures` service of e2e/compose.e2e.yaml. The same commits come out every time.
set -eu
out=${1:?usage: repos.sh <folder>}
sources=$(cd "$(dirname "$0")/sources" && pwd)

# It empties the folder, so it takes only one that is empty or that it filled itself.
marker=.aleph-fixtures
[ -e "$out/$marker" ] || [ -z "$(ls -A "$out")" ] || { echo "not empty and not mine: $out" >&2; exit 1; }
find "$out" -mindepth 1 -maxdepth 1 -exec rm -rf {} +
: > "$out/$marker"
cd "$out"
# The mount point of a new volume keeps the image's mode; the worker is another user and must read it.
chmod 755 .

export HOME=/tmp
export GIT_AUTHOR_NAME=fixture GIT_AUTHOR_EMAIL=fixture@example.test GIT_AUTHOR_DATE='2024-01-01T00:00:00Z'
export GIT_COMMITTER_NAME=fixture GIT_COMMITTER_EMAIL=fixture@example.test GIT_COMMITTER_DATE='2024-01-01T00:00:00Z'

repository() {
  git init --quiet --initial-branch=main "$1"
  cp -R "$sources/." "$1/"
  git -C "$1" add --all
  git -C "$1" commit --quiet -m 'A greeter'
}

# What can be indexed: plain, two folders down, with a space in its name, and bare. The contract
# tests keep `shared` registered and only read it, and `scratch` is the one whose jobs they change.
repository plain
repository shared
repository scratch
repository group/nested
repository 'with space'
git clone --quiet --bare --no-hardlinks plain bare.git

# What is refused: a `.git` file, objects borrowed from another repository, a linked folder, a link
# inside `.git`, a folder the worker may not read, and a name that would read as another (it ends in
# U+202E, which turns the text after it around).
git -C plain worktree add --quiet "$out/worktree" -b side
git clone --quiet --shared plain borrowing
ln -s plain linked-dir
repository linked-ref
ln -s /etc linked-ref/.git/elsewhere
mkdir locked
chmod 000 locked
repository "$(printf 'gpj\342\200\256')"

# A link to a file is no repository and is not listed.
ln -s plain/settings.gradle.kts linked-file

# One folder deeper than the worker looks.
repository deep/one/two/three
