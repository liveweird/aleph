# Indexing

How a repository becomes elements and dependencies. So far the index job records an **inventory**: the commit, its
files with their sizes and lines, and what was left out and why. It reads no syntax and binds no names yet. Below the
job are the numbers measured before the rest is built. The vocabulary is in `model.md`.

## The index job

The worker (`server/apps/aleph-worker`) takes one job at a time: the oldest that is `PENDING`, or `RUNNING` with an
expired lease. Between jobs it sweeps, a bounded step at a time.

### What it checks again before it reads

The scan's verdict counts for nothing here: the folder may have changed since. Each rule has a test in
`gitrepo_tests.blood`, the last one in `index_tests.blood` too. A broken rule ends the job as `FAILED`.

| Check | `errorCode`, `errorDetail` |
|---|---|
| The location is `.`, or names joined by `/` without `.` and `..` | `REPOSITORY_UNSAFE`, `LOCATION` |
| Every folder on the way is there and is a real folder, not a link | `REPOSITORY_UNSAFE` `SYMLINK`, `REPOSITORY_NOT_FOUND` or `REPOSITORY_UNREADABLE` |
| `.git` is a folder, or the folder is a bare repository | `REPOSITORY_UNSAFE` `GIT_FILE`, `REPOSITORY_NOT_FOUND` |
| The scan's own rules for the git directory (`security.md`): `commondir`, `alternates`, links, unreadable entries | `REPOSITORY_UNSAFE` with that reason |
| With every link resolved, the git directory is still under the mounted folder | `REPOSITORY_UNSAFE`, `OUTSIDE_ROOT` |
| Nothing anywhere under `objects` and `refs` is a link, and neither the entries nor the pack indexes are too many or too large | `REPOSITORY_UNSAFE` `SYMLINK`, `GIT_DIRECTORY_TOO_LARGE` |
| Every step from `HEAD` stays under `refs/`, at most five of them | `REPOSITORY_UNSAFE` `REF`, `REPOSITORY_CORRUPT`, `REPOSITORY_EMPTY` |
| The object format is one the library reads | `REPOSITORY_UNSUPPORTED` |
| After the last file, all of the above still holds and the folders are the very same ones | `REPOSITORY_CHANGED` |

The last check sees what is there at that moment. It does not see that `objects` or `refs` were swapped for links and
back again during the job (`security.md` "What the index job checks").

`git gc` may run while a job does. A read that fails opens the object store anew and is tried once more, so an object
that was packed or repacked meanwhile is found.

The Git library is told where everything is: the repository is named outright, so it discovers nothing and reads no
`commondir`, and the objects are opened by their folder, so it reads no `alternates`. A commit is read once, by id,
so a commit made during the job changes nothing.

### What it records

One `revisions` row per commit indexed, with `revision_components` (what produced it) and `revision_counts`.

- A row of `files` for each file a plugin claims by its extension (the registry answers, the worker knows none), and
  one for each link and submodule, which are never followed. Mode 100755 is a file like any other.
- A skipped file says why: `TOO_LARGE`, `SYMLINK`, `SUBMODULE` or `WORKER_STOPPED`. A size that no column can hold
  (over 2^63 - 1 bytes, which only a damaged object claims) is not kept.
- A commit dated before the year 1 or after 9999 is recorded at that end of the range.
- Files no plugin claims are only counted (`files`/`no_language`).
- Entries that cannot have a row are counted under `unlisted`: `NAME_NOT_UTF8`, `PATH_TOO_LONG` (over 1024 bytes),
  `DUPLICATE_NAME` (a tree naming one thing twice, which Git does not write itself).
- `files.syntax_errors` and `files.element_id` are empty until the parser step; no count means not parsed. So is
  `files.references_read` false until a second reading takes the file; `files`/`without_references` counts the indexed
  files it did not.

Paths are stored as the repository writes them, control characters included. Whoever shows one treats it as text from
the repository.

A revision is built as `BUILDING` in batches of 500 rows. One last transaction adds the counts, marks the one before
`DISCARDED`, makes the new one `READY` and points `repositories.current_revision_id` at it. A reader that follows that
column sees one whole revision. A replaced revision can be read for 10 more minutes. Then the sweeper marks it
`SWEEPING`, deletes its file rows, 5000 at a time, and leaves it `SWEPT`; a half swept one goes first. It does the same
with the revision of a removed repository. The revision, its counts and what made it stay, for the history.

### The life of a job

A claim holds a job for 60 seconds and is renewed every 5. Every write is fenced on `(id, lease_owner, attempt,
RUNNING)`, so a worker that lost its claim changes nothing. Between two folders, trees or files the worker beats its
heartbeat (every 15 seconds), renews, and looks for a stop signal.

| What happens | The job |
|---|---|
| Stop signal (`docker compose stop`) | `PENDING` again at once; the attempt counts |
| Cancel requested, or the repository removed | `CANCELLED`, noticed within 5 seconds and at the last step at the latest. A job that was asked to stop ends so also when it then fails or is put back |
| Another claim owns it | Left to that one |
| The database fails | Left `RUNNING`; claimed again when the lease ends |
| The worker is killed, or a trap ends it | Claimed again when the lease ends; the half-built revision is discarded |
| It has run for an hour, all attempts together | `FAILED`, `JOB_TIME_LIMIT` |
| More than 100 files broke the reading | `FAILED`, `TOO_MANY_FAILED_FILES` |
| Four attempts used | `FAILED`, `RETRIES_EXHAUSTED` |

From the second attempt on, the worker writes `current_path` before it reads each file. A worker that dies again
leaves the name behind, and the next attempt records it in `index_job_skips` and leaves that file out
(`WORKER_STOPPED`). The first attempt names nothing, so this carries a job past two such files; a third one ends it
(`RETRIES_EXHAUSTED`). A worker killed for another reason at that
moment costs an innocent file one revision; the next job reads it again. A worker that lives and gives a job up, since
the database fails it, takes the name back.

`running_ms` is the job's running time: every write that moves the heartbeat adds what passed since the one before. It
leaves out the waiting between attempts, and a killed worker loses only what followed its last heartbeat.

### Limits

All are in `limits.blood`. None cuts anything silently.

| Limit | Value | Reaching it |
|---|---|---|
| Size of a file that is read | 1 MiB | The file is skipped, `TOO_LARGE` |
| Files and links of a revision | 50,000 | `FAILED`, `TOO_MANY_FILES` |
| Tree entries of a commit | 500,000 | `FAILED`, `TOO_MANY_ENTRIES` |
| Path length | 1,024 bytes | Counted as `unlisted` |
| Entries under `objects` and `refs`, counted after each folder is listed whole | 1,000,000 | `FAILED`, `GIT_DIRECTORY_TOO_LARGE` |
| Pack indexes under `objects/pack`, which the Git library loads | 1,000, and 512 MiB together | `FAILED`, `GIT_DIRECTORY_TOO_LARGE` |
| Memory of the worker (`operations.md`) | 3 GB | The worker ends and starts again; the job uses an attempt |
| Running time of a job | 1 hour | `FAILED`, `JOB_TIME_LIMIT` |
| Files that broke the reading | 100 | `FAILED`, `TOO_MANY_FAILED_FILES` |
| Attempts | 4 | `FAILED`, `RETRIES_EXHAUSTED` |

A single read cannot be interrupted, and it can take long: a file of at most 1 MiB may lie behind 64 deltas of up to
64 MiB each, so one read may take a minute. A tree or a commit is bounded only by the Git library (64 MiB). The whole
list of files is held in memory. The folder is scanned only while no job waits.

## Measured with the real worker (2026-12-27)

A synthetic repository of 50,000 Kotlin files (160 MB, 4.2 million lines, one 27 MB pack) in the Compose stack on a
developer's machine. Read the times as rough.

| Measure | Value |
|---|---|
| The whole job, not throttled | 1.0 to 1.4 s |
| The same with the worker held to 0.01 CPU | 90 s, longer than a lease |
| Longest gap between the job's heartbeats then | 3.6 s; the lease never had less than 58 s left |
| Longest gap between the worker's heartbeats then | 15.1 s (it beats every 15 s) |
| A stop signal in mid-job | Stopped in 0.2 s, exit code 0, the job `PENDING` |
| Killed with `SIGKILL` | Claimed again 60 s later, the previous revision current throughout |
| Sweeping 181,000 file rows | 2.2 s |

The content is uniform and compresses well, so real code will read more slowly. Nothing was parsed.

## What the experiments showed (2026-12-27)

The machine was busy during the runs, so read the times as rough and on the slow side. Blood 0.0.23, PostgreSQL 18 with
default settings, Toadie at `3489ed58` (643 Kotlin files, 8.3 MB).

| Question | Answer |
|---|---|
| Does Blood read files from Git correctly? | Yes: all 643 files are identical to what `git cat-file` returns |
| How long do parsing and reading the syntax trees take? | About 1 s for 2.1 million nodes (a 49 MB stream), with 3 MB of memory in the reader |
| How much memory does a table of 2 million names need? | About 300 MB |

## At the size we design for

The target is 50,000 files. These times come from generated data: 2 million elements and 6 million dependencies.

| Query | Time |
|---|---|
| Children of an element; dependencies of an ordinary element | 1 to 4 ms |
| The 300 most connected namespaces, files or declarations | 1 to 80 ms |
| Dependencies between the files or declarations of one scope | 60 to 190 ms |
| What points into a scope from outside | 1.1 to 1.4 s |
| Everything that points at one hub with 300,000 incoming dependencies | 1.6 s |
| Search by name for something rare | 3 to 4 s |
| The same search with a trigram index | about 2 ms |

The API answers one request at a time and ends it after 4 seconds, so the last four rows decide the design:

- Name search needs a trigram index from the start.
- A page and its total come from one query.
- Sums for the declaration level were expected too. The real tables do without them (below).
- An element's weight, by which the most connected are chosen, is stored and indexed.

Two smaller facts for the file walk: an executable file (mode 100755) is source too, and links are skipped.

## The tables, measured (2026-12-27)

One revision of generated data, skewed like real code: 500,000 elements, 3.5 million dependencies, 450,000 unresolved
rows, 4 million roll-up rows, 11,000 files, one hub with 300,000 incoming dependencies, and a second revision beside
it. PostgreSQL 18.7 with default settings and JIT off, on a machine with a load of 12 to 22, so the times are on the
slow side. Each query ran once after a restart of the server (cold) and then three times (warm, the median).

| Query | Cold | Warm |
|---|---|---|
| A page of elements in any order, filtered or searched by name | up to 290 ms | up to 70 ms |
| One element with its ancestors | 4 ms | 1 ms |
| Dependencies of an ordinary element | 1 to 30 ms | up to 14 ms |
| Dependencies of the hub, at the declaration or member level | 0.3 to 0.7 s | 0.2 to 0.7 s |
| A page of unresolved names (a search scans them all) | up to 180 ms | up to 190 ms |
| The places behind a dependency | up to 130 ms | up to 110 ms |
| Graph of modules, namespaces or files, whole or in a scope | 0.1 to 1.1 s | 0.1 to 1.3 s |
| Graph of declarations or members in a scope | 0.05 to 1.6 s | 0.02 to 1.5 s |

**The design target is unmeasured in these tables.** They have not been filled to 50,000 files and 2 million elements:
the times above are for a quarter of that many elements.

One revision takes about 1.9 GB: dependencies 620 MB, roll-ups 700 MB, elements 460 MB, unresolved names 120 MB.
Inserted 500 rows a statement over one connection, with every index in place: 10,000 elements a second, 67,000
dependencies, 72,000 unresolved rows and 54,000 roll-up rows, so about three minutes for a revision of this size.

What the queries need, so that they stay this fast:

- **JIT off.** The planner cannot tell how many rows a range of ids holds, expects millions, and then spends 1 s
  compiling a query that runs for 0.6 s. The times above hold only with `jit=off` on the API's connections, which comes
  with the routes that read these tables.
- **One index probe for each member.** For the declaration graph, join the members of the chosen declarations to
  `dependencies` through `LATERAL ... OFFSET 0`. A plain join scans the whole table: 2.5 to 3 s.
- **No join of a result with its own ranking.** Ranking the edges with a window function took the module graph from
  1.4 s to 70 ms; the planner had expected one row and compared every edge with every pair.
- **No sums for the declaration level.** Counted from the dependencies, its graph is inside the limit. Counted with
  plain joins it took 5 s.
- **Ranges of ids only for the repository.** An external element is walked by `parent_id`.

## How far syntax alone gets (2026-12-27)

A prototype bound names with the planned rules and was compared with the compiled classes of Toadie, Flow and Lettuce.
The rules were written on one half of Toadie's files; the numbers come from the other half and from the other two
projects. All three have one author and one stack (Ktor, Exposed), so nothing is known yet about Spring or other styles.

| Measure | Toadie | Flow | Lettuce |
|---|---|---|---|
| Calls marked exact that are right | 100.0% | 99.9% | 100.0% |
| Dependencies between classes that are right, without what bytecode cannot show | 99.9% | 100.0% | 100.0% |
| Dependencies between classes found, exact ones only | 88% | 87% | 84% |
| Calls between declarations found, exact ones only | 91% | 91% | 79% |
| Dependencies between packages found, with candidates | 100% | 100% | 100% |

So what Aleph shows as certain can be trusted, and what it misses has to be visible. On Toadie 22% of the call sites
stayed unresolved, mostly because the type of the receiver is never written.

### Rules that came out of it

- **Exact:** own members, the same file, explicit imports, the same package, local functions, receivers with a written
  type or a constructor call as their initialiser, type names.
- A `private` top-level declaration of another file is invisible. Forgetting this caused 25 of the 30 wrong calls.
- An extension called without a receiver is exact only when the receiver's type is known to match, or nothing else fits.
- Inside an extension function, members of the receiver's type come before top-level names.
- An extension property without a written receiver is a candidate at most. On an unknown receiver it stays unresolved.
- When all candidates of a call are in one type or file, the dependency on that type or file is exact although the
  overload is not.
- Imports count as exact dependencies between packages.
- Simple inference is worth building: initialisers, expression bodies, `it` and loop variables over a written element
  type, and a small table of the standard library. It raises the share found by 3 to 5 points for class dependencies and by 9 to 15 points for reads.
- Known to stay wrong: a smart cast on `this`.
- For a Ktor plugin: `attributes[Key]` has the type of the key. That raised the share of Lettuce's calls found by 11 points.

### How to measure it again

Class files do not show constants, inline functions and erased types. Compared with them directly, even a perfect tool
seems wrong in 3 to 6% of the class dependencies and 6 to 11% of the package dependencies. So precision is counted without these three, or with the inline functions
read from the class files' source maps.
