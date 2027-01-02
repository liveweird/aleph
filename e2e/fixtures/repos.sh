#!/bin/sh
# Builds the repositories of the test stack in the folder given, replacing what an earlier run made.
# Runs in the `fixtures` service of e2e/compose.e2e.yaml. The same commits come out every time.
set -eu
out=${1:?usage: repos.sh <folder>}
sources=$(cd "$(dirname "$0")/sources" && pwd)
shop=$(cd "$(dirname "$0")/shared" && pwd)
mixed=$(cd "$(dirname "$0")/mixed" && pwd)
maven=$(cd "$(dirname "$0")/maven" && pwd)
tables=$(cd "$(dirname "$0")/tables" && pwd)
endpoints=$(cd "$(dirname "$0")/endpoints" && pwd)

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
repository scratch
repository group/nested
repository 'with space'
git clone --quiet --bare --no-hardlinks plain bare.git
# `plain` says where it is hosted, with a made-up user name and secret that no answer may hold.
git -C plain remote add origin 'https://made-up-user:made-up-s3cr3t@github.com/made-up-org/plain.git'

# `shared` holds a small code base with a known answer (shared.expected.mjs), and beside it what is
# recorded and never read: a file over the size limit of 1 MiB, made here rather than kept in Git, a
# link and a submodule.
git init --quiet --initial-branch=main shared
cp -R "$shop/." shared/
{
  printf 'package shop.core\n\nclass Catalogue\n\n'
  yes '// Only to be larger than a file may be.' | head -n 30000
} > shared/core/src/main/kotlin/shop/core/Catalogue.kt
mkdir shared/docs
ln -s ../core/src/main/kotlin/shop/core/Customer.kt shared/docs/Customer.kt
git -C shared add --all
# A submodule as Git records it: a commit named in the tree, which nothing here holds or fetches.
git -C shared update-index --add --cacheinfo 160000,1111111111111111111111111111111111111111,vendor/lib
mkdir -p shared/vendor/lib
# Its first commit has another `discount` in Pricing.kt, so that one function has changed since it was made.
pricing=app/src/main/kotlin/shop/app/Pricing.kt
sed 's/total += 10$/total += 9/' "$shop/$pricing" > shared/$pricing
git -C shared add $pricing
git -C shared commit --quiet -m 'feat: open the shop'
cp "$shop/$pricing" shared/$pricing
git -C shared add $pricing
git -C shared commit --quiet -m 'A shop'
# Its origin is written the way SSH takes it, the host in capitals, which the web does not tell apart.
git -C shared remote add origin 'git@GitHub.com:Made-Up-Org/Shop.git'

# `habits` holds files that five commits changed together. Discount.kt and Refund.kt say nothing of each other, Till.kt
# uses Discount.kt and changed once more on its own, till.yaml is in a language Aleph does not read, and a readme and a
# test come along. The contract tests keep it registered and only read it.
git init --quiet --initial-branch=main habits
code=habits/src/main/kotlin/till
tests=habits/src/test/kotlin/till
mkdir -p "$code" "$tests"
till() { printf 'package till\n\nclass Till(val discount: Discount) {\n    fun open(): Int = discount.rate() + %s\n}\n' "$1" > $code/Till.kt; }
for round in 1 2 3 4 5; do
  printf 'package till\n\nclass Discount {\n    fun rate(): Int = %s\n}\n' "$round" > $code/Discount.kt
  printf 'package till\n\nclass Refund {\n    fun days(): Int = %s\n}\n' "$round" > $code/Refund.kt
  till "$round"
  printf 'package till\n\nclass RefundTest {\n    fun expected(): Int = %s\n}\n' "$round" > $tests/RefundTest.kt
  printf 'days: %s\n' "$round" > habits/till.yaml
  printf 'Round %s.\n' "$round" > habits/README.md
  git -C habits add --all
  git -C habits commit --quiet -m "feat: round $round"
done
till 6
git -C habits add --all
git -C habits commit --quiet -m 'fix: the till alone'

# `hub` holds one file that six others use, in two packages. Two commits changed its private `base`, which reaches all six
# through `rate`; one changed `rare`, which only one of them uses. A test uses `rate` too and is never reached. Read only.
git init --quiet --initial-branch=main hub
code=hub/src/main/kotlin/hub
mkdir -p $code/rates $code/desks $code/offices hub/src/test/kotlin/hub
rates() { printf 'package hub.rates\n\nclass Rates {\n    fun rate(): Int = base() * 2\n\n    fun rare(): Int = %s\n\n    private fun base(): Int = %s\n}\n' "$1" "$2" > $code/rates/Rates.kt; }
user() { printf 'package hub.%s\n\nimport hub.rates.Rates\n\nclass %s(private val rates: Rates) {\n    fun price(): Int = rates.%s()\n}\n' "$1" "$2" "$3" > $code/$1/$2.kt; }
rates 1 1
for name in North South East; do user desks $name rate; done
for name in Lyon Oslo; do user offices $name rate; done
printf 'package hub.offices\n\nimport hub.rates.Rates\n\nclass Rome(private val rates: Rates) {\n    fun price(): Int = rates.rate() + rates.rare()\n}\n' > $code/offices/Rome.kt
printf 'package hub\n\nimport hub.rates.Rates\n\nclass RatesTest {\n    fun expected(): Int = Rates().rate()\n}\n' > hub/src/test/kotlin/hub/RatesTest.kt
git -C hub add --all
git -C hub commit --quiet -m 'feat: rates for everyone'
rates 1 2
git -C hub commit --quiet -am 'fix: the base is two'
rates 2 2
git -C hub commit --quiet -am 'feat: a rare rate'
rates 2 3
git -C hub commit --quiet -am 'feat: the base is three'

# `mixed` holds a server in Kotlin and a web app in TypeScript, JSX and JavaScript. Read only.
git init --quiet --initial-branch=main mixed
cp -R "$mixed/." mixed/
git -C mixed add --all
git -C mixed commit --quiet -m 'feat: orders'

# `maven` holds the modules of a Maven build, one of them only in a profile, with Java and Kotlin in one package, each
# using the other. Its root names a module that is not there. Read only.
git init --quiet --initial-branch=main maven
cp -R "$maven/." maven/
git -C maven add --all
git -C maven commit --quiet -m 'feat: a depot'

# `tables` declares tables with Exposed and with Jakarta, and reads, writes and relates them. Read only.
git init --quiet --initial-branch=main tables
cp -R "$tables/." tables/
git -C tables add --all
git -C tables commit --quiet -m 'feat: a shop with tables'

# `endpoints` serves routes of Ktor and one resource of Jakarta REST, and uses tables behind them. Read only.
git init --quiet --initial-branch=main endpoints
cp -R "$endpoints/." endpoints/
git -C endpoints add --all
git -C endpoints commit --quiet -m 'feat: a shop with endpoints'

# Nothing is committed in it, so it can be added and never gets a revision: what a journey needs to
# see a repository without results, however fast the worker is.
git init --quiet --initial-branch=main empty

# For the browser journeys that add a repository or index it again, which `shared` is not to be used
# for: two copies of it, and one large enough that a job of it can be watched and cancelled.
git clone --quiet --no-hardlinks shared journey
git clone --quiet --no-hardlinks shared redrawn
# The journeys follow its links to the source control, which no network of theirs reaches.
git -C journey remote set-url origin 'git@github.com:Made-Up-Org/Journey.git'

git init --quiet --initial-branch=main large
part=0
while [ "$part" -lt 100 ]; do
  folder=large/src/main/kotlin/big/p$part
  mkdir -p "$folder"
  number=0
  while [ "$number" -lt 20 ]; do
    {
      printf 'package big.p%s\n\nclass Item%s(val price: Int) {\n' "$part" "$number"
      printf '    fun total(count: Int): Int = price * count\n}\n'
      for sum in 1 2 3 4 5 6 7 8; do
        printf '\nfun sum%s_%s(items: List<Item%s>): Int {\n    var all = 0\n' "$sum" "$number" "$number"
        printf '    for (item in items) all += item.total(%s)\n    return all\n}\n' "$sum"
      done
    } > "$folder/Sums$number.kt"
    number=$((number + 1))
  done
  part=$((part + 1))
done
git -C large add --all
git -C large commit --quiet -m 'Many sums'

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
