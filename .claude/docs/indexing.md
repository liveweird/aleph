# Indexing

How a repository becomes elements and dependencies: the index job, its limits, and what was measured. The vocabulary
is in `model.md`.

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

The job holds these folders open from the first check to the last (`Held` in `gitrepo.blood`). File sharing on a Mac
makes up the ids of what is in a shared folder, and OrbStack was seen to give a folder that nobody had open another one
within a minute or two: jobs of 80 seconds and more then ended with `REPOSITORY_CHANGED` although nothing had changed. With 21
folders of a busy machine, 6 of the 10 that nobody held had another id after 55 seconds, and none of the 11 held ones.

The last check sees what is there at that moment. It does not see that `objects` or `refs` were swapped for links and
back again during the job (`security.md` "What the index job checks").

`git gc` may run while a job does. A read that fails opens the object store anew and is tried once more, so an object
that was packed or repacked meanwhile is found.

The Git library is told where everything is: the repository is named outright, so it discovers nothing and reads no
`commondir`, and the objects are opened by their folder, so it reads no `alternates`. `HEAD` is read once, and
everything after that by id, so a commit made during the job changes nothing.

### What it records

One `revisions` row per commit indexed, with `revision_components` (what produced it, the parsers included) and
`revision_counts`. The job reads the commit twice:

1. **Declarations** (phase `READING`). Each file goes through its language's parser, and the plugin takes what it
   declares and names. Then each platform assembles its files into elements, which are numbered in pre-order.
   Before the numbering, where a path of an endpoint is written with a name, the join reads some files again: those
   with such a path, then in at most three rounds the files that declare the constants they name, and then the first
   ones once more where a constant of another file is needed ([plugins.md](plugins.md), step 2b). With no such path
   no file is read again.
2. **References** (phase `RESOLVING`, whose progress counts from zero again). The files are read and parsed again, the
   platform binds what they name, and the core scores the constructs of each file. Dependencies and unresolved names
   are written as they come, so no parse tree or reference list outlives its batch.

Then the elements, with their weights, the roll-ups, the counts and the rows of the files are written. After the history
and the changes the files are grouped by how they use each other (`model.md`, "Groups by coupling"). Where a row is refused
or a statement takes too long the revision is published without groups. From its third attempt on a job leaves them out,
in case grouping is what ended the ones before. The time limit of the whole job still counts.

Last, each endpoint is followed to the tables its code can reach (`model.md`, "From an endpoint to its tables",
`apps/aleph-worker/ways.blood`). The callables, types, extensions and values of the repository and what they call, take
over and use are read a page at a time and held while the endpoints are followed, one after another. A revision with no
endpoint reads none of them. A refused row or a statement that takes too long leaves the revision without the ways, and
from its third attempt on a job leaves them out, as for the groups. The log says `ways=done|not_done ways_ms=`, and with
endpoints their number, `way_work=` of the 20,000,000 a revision may take, and `ways_cut=`. A unit of that work is a
callable walked, a hop or a use gone through, one thing looked at below a type or on a line, or a visit gone back over to
keep a way. In a release build 20,000,000 units took 0.5 to 7 s on three made-up graphs (100,000 callables calling two
others each, near or far, and 1,000 that all call each other; 2027-01-02, a loaded machine).

On real projects, on the same day; the time is that of two runs, on a calmer and a loaded machine:

| | Elements | Endpoints | `way_work` | Time of the step |
|---|---|---|---|---|
| Conductor | 51,438 | 198 | 736,703 | 1.1 to 2.8 s |
| GeoPulse | 37,849 | 366 | 172,113 | 0.6 to 1.4 s |
| Flow | 34,370 | 118 | 39,238 | 0.8 to 0.9 s |

The whole worker held at most 178 MB while it indexed ten such projects one after another. A repository of a million
elements was not tried. The bound is 27 times what Conductor takes, so a repository many times larger still fits.

- A row of `files` for each file a plugin claims by its extension (the registry answers, the worker knows none), and
  one for each link and submodule, which are never followed. Mode 100755 is a file like any other.
- A skipped file says why: `TOO_LARGE`, `SYMLINK`, `SUBMODULE`, `WORKER_STOPPED`, `TIMEOUT` or `PARSER_FAILED`. A size
  that no column can hold (over 2^63 - 1 bytes, which only a damaged object claims) is not kept.
- A commit dated before the year 1 or after 9999 is recorded at that end of the range.
- Files no plugin claims are only counted (`files`/`no_language`).
- Entries that cannot have a row are counted under `unlisted`: `NAME_NOT_UTF8`, `PATH_TOO_LONG` (over 1024 bytes),
  `DUPLICATE_NAME` (a tree naming one thing twice, which Git does not write itself).
- `files.syntax_errors` is empty for a file that was not parsed. `files.references_read` says that the second reading
  took the file. A file that only the second reading could not parse keeps its status and its elements, has no
  dependencies of its own, and is counted in `files`/`without_references`.

Paths are stored as the repository writes them, control characters included. Whoever shows one treats it as text from
the repository.

**Where the repository is hosted** is read once a job, after `HEAD` is opened, from the `url` of its remote `origin`
(`remote.blood`; `security.md`, "The repositories folder"). The job logs `source_address=found`, `none` or `unreadable`,
never the address. The transaction that publishes the revision writes it to `repositories.detected_source_url` and
`detected_source_host`, and empties both where nothing was found. A `config` that cannot be read or understood proposes
nothing and never fails or holds up a job.

A revision is built as `BUILDING` in batches of 500 rows. The worker then analyzes the large tables, so that the planner
knows the new rows before anybody asks for them (`persistence.md`). One last transaction adds the counts, marks the one
before `DISCARDED`, makes the new one `READY` and points `repositories.current_revision_id` at it. A reader that follows
that column sees one whole revision. A replaced revision can be read for 10 more minutes. Then the sweeper marks it
`SWEEPING`, deletes its rows of the large tables, table by table and up to 5000 of a table at a time, and leaves it
`SWEPT`; a half swept one goes first. A scan of the folder that is due runs between two steps. It does the same with the
revision of a removed repository. The revision, its counts and what made it stay, for the history.

### The history

After the results, phase `HISTORY` stores the commits that can be reached from the indexed one, and the files of any
type that each changed (`history.blood` reads, `commits.blood` stores). What each table holds is in `persistence.md`.

- **The walk** reads every commit, parents before children, one a step. The Git library's own `Walk.walk` is not used:
  it runs in one go, so the job could lose its lease, it keeps every message in memory, and at its ceiling it stops
  without saying so.
- **The comparison** reads one folder a step on every side, and skips a folder that is the same as that of some parent.
  A commit with one parent has all that differs from it. The first commit adds every file. A merge has only the paths
  that differ from every parent, as `git log -c` lists them, with the content id and the kind as seen from the first
  parent. What a merge brings together is in the commits it merges.
- **Only commits that are not stored yet are compared**, so the second job of a repository is quick. A commit goes in
  with all that belongs to it in one transaction, parents first; a job that is stopped leaves whole commits, and the
  next one goes on.
- **A rewritten history** (a rebase, another branch checked out): publishing marks the commits that are no longer
  reachable, and takes the mark off those that are again. After 10 minutes the sweeper deletes them (`persistence.md`).
- Paths and people get their rows before the commits do, each slice on its own. The commits of a batch then go in with one
  transaction, which takes the row of the job only at its end, so a cancel does not wait for it. A stop does: it is seen
  after the batch, and one commit of the largest size is a batch.
- Changed paths that are not UTF-8 or over 1,024 bytes have no row and are counted on the commit (`unlisted_changes`).
- **Not read:** lines added and removed, other branches, tags, notes, `.mailmap`.

**What the commits mean** is worked out next, in the same phase and the same time (`readings.blood`): the kind of each
commit (`kinds.blood`), the renames in it (`renames.blood`), and what changed in each file that a plugin parses
(`core/fingerprint.blood`). Only commits not yet read by the present rules are read, so the first index after an upgrade
takes longer and the next ones do not.

- What fails or runs out of time leaves the revision with its history and without the component `history_rules`; the next
  job goes on. A second attempt of a job leaves this step out, because it may be what ended the worker.
- An old version of a file that is missing or damaged, or that the parser cannot take, leaves only its own changes out. It
  would be so at every index, and must not keep the other commits from being read.
- Versions are parsed 250 pairs at a time, and up to 5,000 versions or 128 MiB are kept for the next ones. A version
  keeps up to 128 KiB of names; one with more never counts as differing in names only.
- The sums are made before the revision is published, each in a statement of up to 30 seconds. One that fails costs the
  readings, not the revision.

**What changed in each declaration** comes out of the same reading. Every version of a file leaves a digest of the own
code of each of its declarations, and the two sides are matched (`core/lineage.blood`; the rules are in `model.md`
section 3). Then the changes are counted for the elements of the revision (`frequency.blood`): all commits are gone
through twice, oldest first, once to find which history each element has and once to count.

- What cannot be told is not measured: an element whose history has no beginning that Aleph saw, or that passes a version
  of its file that could not be read. The file itself counts such a commit as a change.
- Above a limit no element has numbers, `revision_counts` has `history.pieces` `too_many` with the number of commits, and
  the log says `changes=not_counted`. A statement that takes too long costs the numbers and not the job.
- Commits are stored before their batch is done once 200,000 changes of declarations are held.

**Files that change together** are counted last (`co_changes.blood`; the rules are in `model.md` section 4). The changes
of all commits are gone through once, oldest first, and each file of the commit's tree, of any type, gets the commits of
its history.

- The pairs of one file are counted at a time, so memory follows the changes and the pairs kept, never all pairs.
- Above the limit the weakest pairs are left out, and the revision says how many.
- What fails or runs out of time costs the pairs and nothing else: the log says `co_changes=not_done`.
- Why a pair is set aside is told from the paths (`asides.blood`). Only for pairs that nothing else sets aside are the
  first 1,000 bytes of the files read, for a mark that a tool wrote them.

The history is not meant to cost the revision. What keeps it from being stored is recorded as `revisions.history`, and the
revision is published without one, never with a part of it:

| `history` | When |
|---|---|
| `COMPLETE` | Every commit is stored |
| `SHALLOW` | `.git/shallow` is there: the clone lacks its older commits |
| `TOO_LARGE` | Over a limit below |
| `UNREADABLE` | A commit or a folder is missing or damaged, or the database refused a row of it |
| `INCOMPLETE` | The repository's row stayed locked. Or the time was used up: 20 minutes, and never more than half of what the job has left once 10 minutes are kept for the steps after it. Or it is the third attempt of a job, because the history may be what ended the worker |

### The life of a job

A claim holds a job for 60 seconds and is renewed every 5. Every write is fenced on `(id, lease_owner, attempt,
RUNNING)`, so a worker that lost its claim changes nothing. Between two folders, trees or files the worker beats its
heartbeat (every 15 seconds), renews, and looks for a stop signal.

| What happens | The job |
|---|---|
| Stop signal (`docker compose stop`) | `PENDING` again at once, or after the batch of commits being stored; the attempt counts |
| Cancel requested, or the repository removed | `CANCELLED`, noticed within 5 seconds and at the last step at the latest. A job that was asked to stop ends so also when it then fails or is put back |
| Another claim owns it | Left to that one |
| The database fails | Left `RUNNING`; claimed again when the lease ends |
| The worker is killed, or a trap ends it | Claimed again when the lease ends; the half-built revision is discarded |
| It has run for an hour, all attempts together | `FAILED`, `JOB_TIME_LIMIT` |
| More than 100 files broke the reading | `FAILED`, `TOO_MANY_FAILED_FILES` |
| A parser is missing or does not start | `FAILED`, `PARSER_UNAVAILABLE` |
| A parser twice tried what its sandbox forbids | `FAILED`, `PARSER_FORBIDDEN_CALL` |
| One pass of a language's parser, writes included, took over 30 minutes | `FAILED`, `PARSER_TIME_LIMIT` |
| A row or an element points at no element or has an unknown kind, or a kind is stored with another category | `FAILED`, `ANALYSIS_FAILED` |
| Four attempts used | `FAILED`, `RETRIES_EXHAUSTED` |

From the second attempt on, the worker takes one file at a time, writes `current_path` before it reads it and clears it
once it is done with the file. A worker that dies again leaves the name behind, and the next attempt records it in
`index_job_skips` and leaves that file out (`WORKER_STOPPED`). The first attempt names nothing, so this carries a job
past two such files; a third one ends it (`RETRIES_EXHAUSTED`). A worker killed for another reason at that moment costs
an innocent file one revision; the next job reads it again. A worker that lives and gives a job up, since the database
fails it, takes the name back.

`running_ms` is the job's running time: every write that moves the heartbeat adds what passed since the one before. It
leaves out the waiting between attempts, and a killed worker loses only what followed its last heartbeat.

### Limits

All are in `limits.blood`. None cuts anything silently, except that of a commit no more than 50 co-authors are read, and
only from the last 64 KiB of its message.

| Limit | Value | Reaching it |
|---|---|---|
| Size of a file that is read | 1 MiB | The file is skipped, `TOO_LARGE` |
| Files and links of a revision | 50,000 | `FAILED`, `TOO_MANY_FILES` |
| Tree entries of a commit | 500,000 | `FAILED`, `TOO_MANY_ENTRIES` |
| Path length | 1,024 bytes | Counted as `unlisted` |
| Commits of a history | 200,000 | No history, `TOO_LARGE` |
| Changes of one commit, and tree entries read to find them | 500,000 each | No history, `TOO_LARGE` |
| Changes of all commits | 5,000,000 | No history, `TOO_LARGE` |
| Parents of one commit | 100 | No history, `TOO_LARGE` |
| Paths of one commit, together | 128 MiB | No history, `TOO_LARGE` |
| Time for the history in one job | 20 minutes | No history yet, `INCOMPLETE`; or no readings yet |
| Pairs of files compared for the renames of a commit | 10,000 | Only the same content is found; counted as partial |
| Their text, together | 64 MiB | The same |
| Changes of declarations in one commit | 500,000 | No element has numbers of changes |
| The same of all commits that the history reaches | 20,000,000 | The same |
| Declarations of one file version | 20,000 | What is in the file is not measured |
| Pairs of files that change together | 200,000 | The weakest are left out, and the revision says how many |
| Settings files, poms and `package.json` of a revision | 1,000 | `FAILED`, `BUILD_TOO_LARGE` `PROJECT_FILES` |
| Their text together | 8 MiB | `FAILED`, `BUILD_TOO_LARGE` `PROJECT_TEXT` |
| Modules of a revision | 10,000 | `FAILED`, `BUILD_TOO_LARGE` `MODULES` |
| Elements of a revision, those from outside included | 3,000,000 | `FAILED`, `BUILD_TOO_LARGE` `ELEMENTS` |
| Rows of dependencies and unresolved names of a revision | 20,000,000 | `FAILED`, `BUILD_TOO_LARGE` `ROWS` |
| Entries under `objects` and `refs`, counted after each folder is listed whole | 1,000,000 | `FAILED`, `GIT_DIRECTORY_TOO_LARGE` |
| Pack indexes under `objects/pack`, which the Git library loads | 1,000, and 512 MiB together | `FAILED`, `GIT_DIRECTORY_TOO_LARGE` |
| Memory of the worker (`operations.md`) | 3 GB | The worker ends and starts again; the job uses an attempt |
| Running time of a job | 1 hour | `FAILED`, `JOB_TIME_LIMIT` |
| One pass of a language's parser over the files, writes included | 30 minutes | `FAILED`, `PARSER_TIME_LIMIT` |
| Files that broke the reading | 100 | `FAILED`, `TOO_MANY_FAILED_FILES` |
| Attempts | 4 | `FAILED`, `RETRIES_EXHAUSTED` |

**Reads of settings** have bounds of their own, per framework and file ([plugins.md](plugins.md)
"`spring` and `microprofile`"); passing one leaves reads out and fails nothing. While a repository is linked, each of
the two frameworks holds an index of its own: for each element its module, its source set and whether it is test code
(three vectors, about 17 bytes an element, 51 MB at the 3,000,000 of the limit), and each settings key with its name, only for a repository
that has keys. The two are not shared: they are built from different files and by different rules.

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

## The whole job on real code (2026-12-27)

The committed tree of three projects, indexed through the API in the Compose stack (release build, PostgreSQL 18 with
default settings, 18 processors, batches of 500 rows), twice on an empty database. The machine had other work, so the
ranges are wide.

**Taken before the fixes to the resolver.** Times, memory and size stand; the counts of dependencies, unresolved names
and the shares below are provisional.

| Measure | Toadie `3489ed58` | Flow `ca883a2b` | Lettuce `57b7c95b` |
|---|---|---|---|
| Kotlin files, lines | 643, 160,126 | 916, 175,282 | 461, 110,898 |
| Declarations: parse, read, extract | 1.5 to 3.4 s | 1.7 to 2.2 s | 0.9 to 1.0 s |
| Assembly | 0.1 s at most | 0.05 s | 0.02 s |
| References: parse again, resolve, write dependencies | 3.5 to 6.0 s | 4.1 to 4.3 s | 2.2 to 2.6 s |
| Write elements, roll-ups, counts and files | 1.3 to 1.5 s | 1.6 to 1.8 s | 0.8 to 0.9 s |
| Claimed to published | 6.4 to 11.1 s | 7.5 to 8.4 s | 4.0 to 4.6 s |
| Peak memory of the worker's container | 95 MiB | 109 MiB | 101 MiB |
| Elements (external) | 20,517 (2,874) | 26,680 (2,886) | 14,339 (2,551) |
| References read | 225,335 | 264,013 | 164,344 |
| Dependency rows (places) | 137,631 (201,709) | 156,127 (231,407) | 87,960 (136,883) |
| Unresolved rows | 15,844 | 22,297 | 15,875 |
| Roll-up rows | 32,410 | 40,367 | 23,178 |
| Growth of the database | 76 MB | 84 MB | 46 MB |

No run had a fault, a skipped file or a file with syntax errors. After all three, the large tables take `elements`
85 MB (61 MB of it indexes), `dependencies` 76 MB, `dependency_rollups` 19 MB, `unresolved_references` 15 MB and `files`
1 MB (binary units, as PostgreSQL prints them). Sweeping a replaced Toadie revision took under 5 s from the moment it
was due.

| Share of references | Toadie | Flow | Lettuce |
|---|---|---|---|
| Bound exactly | 46.1% | 46.8% | 40.9% |
| To something outside the repository | 41.0% | 39.1% | 38.6% |
| Receiver's type not known | 9.7% | 11.4% | 16.3% |
| Container or candidate only | 1.8% | 1.3% | 2.4% |
| Not found, or only a prefix found | 1.3% | 1.4% | 1.7% |

## TypeScript and JavaScript on real code (2026-12-28)

The same three projects with the second language, in a stack of its own beside the real one. The machine had other work.

| Measure | Toadie `3489ed58` | Flow | Lettuce |
|---|---|---|---|
| Files, lines | 894, 154,217 | 798, 127,667 | 851, 145,295 |
| Files with text that was not understood | 9 | 0 | 2 |
| Functions and methods, types | 2,904, 672 | 2,507, 707 | 2,235, 699 |
| References outside tests, in tests | 26,315, 91,660 | 27,134, 82,687 | 27,694, 77,816 |
| Declarations of both languages: parse, read, extract | 5.7 to 6.7 s | 6.6 to 7.6 s | 4.5 to 8.7 s |
| References of both languages | 12 to 19 s | 19 s | 6 to 8 s |
| Reading all commits again, once | 40 s | 69 s | not noted |

No run had a fault, and no file was skipped.

| Share of references outside tests | Toadie | Flow | Lettuce |
|---|---|---|---|
| Bound exactly | 48.7% | 56.6% | 52.8% |
| To something outside the repository | 38.5% | 29.7% | 34.9% |
| Receiver's type not known | 12.8% | 13.6% | 11.9% |
| Not found | 0.0% | 0.0% | 0.3% |

In tests 30 to 33% have an unknown receiver, because a test is mostly `expect(..).toBe(..)` and `screen.getByRole(..)`.
These figures are from before the written types of values were followed.

**With the written types of values (2026-12-29),** at the same commits, more references are told: the reads after a value
of which the file shows a type (`plugins.md` "The lookup of the `ecma` platform"). So the shares are of a larger whole.

| References outside tests | Toadie | Flow | Lettuce |
|---|---|---|---|
| Told before, now | 26,315, 29,739 | 27,134, 30,768 | 27,694, 29,490 |
| Inside the repository, before | 12,816 | 15,370 | 14,626 |
| Inside the repository, now: exact, on the alias or file | 13,070, 1,715 | 16,328, 979 | 14,795, 982 |
| Receiver's type not known, before and now | 3,360, 4,754 | 3,701, 5,278 | 3,300, 3,826 |

No link of before was lost. Of what is still unknown most is asked of lists, texts and results of libraries.

**Are the new links right?** The TypeScript compiler was asked about every new link into the repository, tests included.
It names the same member for 1,301 of the 1,302 links that name one, and none was wrong; the last could not be found by
its line. Of 1,177 links that end at a type alias it has the same type for 1,173. Of the other four one is wrong, a
field of a schema that is a text (`plugins.md` "What fits badly"), two are right when read, and one could not be told
without the libraries.

**Is what is called exact right?** 12,000 exact links, 4,000 of each project picked by a hash, were checked against the
sources by another program: is the name on the line, and is it declared in that file, or its file imported there? Seven did
not pass, and all seven are right when read: four go through a file that hands the name on, and three are names taken apart
from an array. The check does not see a wrong choice between two things of one name in one file.

**Files made to be slow or deep.** 286 files, 17 MB: one `var` with 100,000 names, 60,000 declarations of one name with
30,000 aliases, 64 files that hand on all of each other, blocks nested 60,000 deep, 200 pieces of real code with characters
swapped. No trap and no fault, 10 files skipped as too deep, 233 MiB at the end. Both reading passes took 29 s, writing
282,000 elements 37 s, comparing the commit 14 s.

What is not found is really not there: globals of k6, a constant that Vite writes in, packages that no `package.json` names.
Of the pairs of files that change together, those whose dependency cannot be told went from 1,118 to 748.

## Java on real code (2026-12-29)

**What is declared, against javac.** 4,939 files of six projects, among them Apollo, Conductor, the DGS framework, Spring
PetClinic and the Quarkus super heroes. The parser of the JDK 21 (`com.sun.source`, syntax only) listed the types, methods,
constructors, fields, constants, components and initialisers of each file, and so did Aleph's index: 69,456 declarations,
and no file differs. The comparison is of kinds and names, file by file, and not of signatures or lines.

**Modules, against Python's XML parser.** The poms of Apollo give 15 modules and those of the super heroes 10, as Aleph
says; one of Apollo's is in no `<modules>`. PetClinic has a pom and a Gradle build and stays one Gradle module.

**Kotlin beside it.** Two projects were indexed by the version before and by this one. Komga: 98,000 rows of elements,
dependencies and unresolved names, all the same. DGS: all dependencies and unresolved names the same; of the elements only
packages, source sets and modules differ, which now hold the complexity and the changes of their Java.

| | Files | Lines | Elements | Commits | Job |
|---|---|---|---|---|---|
| Conductor | 3,225 | 583,000 | 44,549 | 6,379 | 129 s |
| Apollo | 927 | 138,000 | 14,323 | 3,117 | 39 s |
| Komga (Kotlin) | 1,087 | 120,000 | 14,667 | 4,117 | 44 s |
| DGS framework | 404 | 41,000 | 5,255 | 2,124 | 17 s |

The machine was busy with other work, so the times are upper bounds.

**Files made to be slow.** 30,000 names after one type of 40,000 parts took over a minute to read, and 30,000 compact
constructors in a record of 255 components 20 s for the job. The type is now worked out once for all names, and only the
first compact constructor takes the components: 0.4 s and 0.3 s to read.

## Java names on real code (2026-12-29)

**Against javac.** `javac` of the JDK 21 read each project without its libraries and told what each name means that it could
tell. What it says of the project's own declarations was compared with Aleph's links. Here are the names it told and
the share of them that Aleph names exactly:

| | Names | Types | Calls | Fields | Constructors | Imports |
|---|---|---|---|---|---|---|
| Spring PetClinic | 988 | 94.1% | 83.2% | 100% | 100% of 6 | 100% |
| Quarkus super heroes | 6,131 | 99.5% | 97.3% | 98.8% | 9 of 10 | 100% |
| DGS framework | 1,153 | 94.7% | 77.9% | 94.9% | 16 of 29 | 97.3% |
| Apollo | 55,215 | 99.6% | 94.1% | 99.9% | 99.2% | 99.2% |
| Conductor | 175,314 | 98.3% | 93.0% | 99.6% | 88.9% | 93.4% |

**No exact link is known to be wrong.** In 34 places of the five `javac` names another declaration. The 2 of Apollo were read,
and Aleph is right. The 32 of Conductor are of two sorts, of which some were read: overloads that take a type of a library
that `javac` did not have, and classes without a name, where it names the class and Aleph the constructor. 24 links of Conductor that only Aleph has, picked by chance, are right when read. What this cannot show: names that
`javac` itself cannot tell without the libraries, what Lombok writes (compared later, see below), and two files of Conductor on which it fails. Nor
does it show what these projects do not write: a review of the code found a dozen ways to a wrong exact link that the comparison
had not shown, such as a protected constructor of another package beside a public one. They are mended and pinned by tests.

**Read or written.** At all 61,918 uses of a field that could be compared, line by line, Aleph says read, written or both as
`javac` does. The comparison was added after a test had found that `this.x = x` on a final field counted as a read: 665
places in Apollo and 1,193 in Conductor.

At that time, what was not exact was mostly a value taken from a list or a stream (`tasks.get(0).getId()`, `t -> t.getId()`), which is an
unknown receiver. Then come classes that exist in two modules (candidates), types of the own package inside a class that
extends a framework type (candidates), and what Lombok writes (on the type; followed since, see below). Of the constructors most that are missing are
called by enum constants, which is not read.

**Kotlin beside it.** Komga, Toadie, Flow and Lettuce were indexed before and after: every row of elements, dependencies
and unresolved names is the same. In the DGS framework 1,069 unresolved rows of Kotlin went, and the links to Java
that were read are right. The next section has what remains.

**Time.** With the history already read, the job took 8 and 14 s for Apollo and 20 and 36 s for Conductor in two runs, by how
busy the machine was. Memory was not measured.

## Links between Java and Kotlin (2026-12-29)

**Against both compilers.** A small project was written for this, with every way the two languages reach each other that we know
of. `kotlinc` 2.4.20 and `javac` 21 compiled it in a container without a network, and what the classes call and read across the
languages was compared with Aleph's links, line by line.

| 385 compiled edges | Exact | On the type around it | Candidate | Not found |
|---|---|---|---|---|
| Names of the other language's types and members alone | 194 | 13 | 2 | 176 |
| With what the two write differently | 365 | 10 | 0 | 10 |
| With values out of collections | 366 | 10 | 0 | 9 |

No link goes to a wrong declaration. Not found are eight calls of a Java constructor by a Kotlin class that extends it and a call of a
`suspend` function. The project shows only what we thought of: a review found a Java overload
taken for the setter of a Kotlin property, which it did not hold. It is mended and pinned by a test.

**On real code.** In the DGS framework the 168 calls, reads and objects created between the languages were read, and all are right.
Of its Kotlin's unresolved rows 1,072 went and 4 came. Nothing changed in Komga, Toadie, Flow and Lettuce, nor against `javac` in
the Java projects, but for three constructors of DGS that are now exact.

## Values out of the JDK's collections, and functions (2026-12-29)

**Against javac, as before.** Calls, fields and method references of the project's own declarations that `javac` tells and
Aleph does not find at all, and the calls that Aleph names exactly:

| | Missing before | Missing after | Calls exact before | after |
|---|---|---|---|---|
| Spring PetClinic | 8 | 2 | 83.2% | 85.0% |
| Quarkus super heroes | 36 | 1 | 97.3% | 97.5% |
| Apollo | 208 | 22 | 94.1% | 95.3% |
| Conductor | 3,676 | 285 | 93.0% | 97.7% |

Over 1,000 of Conductor's stood in functions passed to its own functional interfaces, and about 500 after a call whose
overload could not be told (`query.add(a).add(b)`).

**Where javac names another declaration.** That is so in 82 places of Conductor, 5 of the DGS framework and 2 of Apollo. They
were read by the pair of declarations (24 pairs in Conductor), with the source of a place where the types alone did not settle
it, and Aleph is right in each. `javac` has no libraries here, and falls for the overload with a type it does not know. In 11 of
Conductor's it names a class without a name, and Aleph the constructor of the class above it.

**The rules for the JDK, checked by themselves.** For the public methods of 62 types of the JDK a program wrote 2,978 calls that
use what the method gives and what it hands to a function. Of the 3,478 names in these and in some written by hand Aleph
names 1,776 exactly, and none otherwise than `javac`. The rest is not told: rare methods, and calls with many overloads.

**What the comparisons did not show.** Two reviews of the code found seven ways to a wrong exact link, such as the first of several
constructors taken for the one that is called, a second function passed to a call taken for the first, and an overload chosen
for `List<? extends Item>` as if it were `List<Item>`. They are mended. One that is older remains, with `Class<? extends Item>`
beside an overload for `Object`; it is in the backlog.

**Kotlin.** Komga and Lettuce have the same rows as before. Toadie has two links more, the key and the value of a `Map<*, *>`. In
Flow a few candidates became exact, in functions passed to a contract of the repository. In the project of both languages 366
of the 385 edges are exact.

## What Lombok writes (2026-12-30)

**Against javac with Lombok on.** Conductor (261 files import Lombok) and GeoPulse (824) were compiled with Lombok 1.18.48 on
the processor path, in a container without a network. For a member that Lombok made, the field that its body reads or assigns
is what `javac` says is meant, so no rule of Aleph takes part in the answer.

| Calls of a member that Lombok wrote | Conductor | Exact before | after | GeoPulse | Exact before | after |
|---|---|---|---|---|---|---|
| Getters | 4,561 | 0 | 98.8% | 13,440 | 0 | 98.9% |
| Setters | 1,951 | 0 | 99.7% | 4,154 | 0 | 92.8% |
| Builder, the method for a field | 3,322 | 0.8% | 100.0% | 7,156 | 3.6% | 99.8% |
| Constructors, on the type | 659 | 91.4% | 99.7% | 1,029 | 77.3% | 99.7% |

`builder()`, `build()` and `log` are links to the type (`Container`) on purpose, so they are not in the table. What stays
possible are setters of classes that extend one from outside (`PanacheEntityBase`), which may have an overload of its own. Two
files of Conductor on which `javac` fails were left out.

**No exact link is known to be wrong.** In GeoPulse the comparison disputes 109 places more than before Lombok was followed. All
were checked against the source, and Aleph is right. In 97 `javac` says nothing, since a library that it did not have ends the
chain; each chain starts at the class that Aleph names. In 11 it names the argument, which has the name of the method
(`.payload(payload(..))`), and in one the type of a value is from a library. In Conductor none is new.

**What did not change.** The elements of both projects are the same. In the eight other projects, which do not use Lombok, every
row of elements, dependencies and unresolved names is.

**What it costs**, as means of three runs each with a new worker, before and after by turns:

| Indexing again | Conductor before | after | GeoPulse before | after |
|---|---|---|---|---|
| Processor time | 10.4 s | 9.9 s | 8.0 s | 8.0 s |
| Memory of the container at its peak | 188 MB | 197 MB | 136 MB | 148 MB |

**The rules** were read off what Lombok made of more than 110 small classes. They show things its documentation does not say, such as
that a written `getIsDone()` keeps `isDone()` from being made and `getName(int, int...)` keeps nothing.

## What framework packages declare (2026-12-30)

Aleph was told which types 71 packages of Jakarta, Spring, Quarkus, MicroProfile, Lombok, JUnit, Mockito and AssertJ declare
([plugins.md](plugins.md)), and the same ten projects were indexed before and after.

| Rows of annotations that are only possible | Before | After |
|---|---|---|
| GeoPulse (Quarkus) | 3,801 | 346 |
| Conductor (Spring) | 590 | 9 |
| Apollo | 102 | 0 |

**No new exact link is known to be wrong.** There are 2,561 in these three projects. `javac` had not been given the libraries, so it
could not judge them. Each was compared with the jars and with the imports of its file instead: the type is in the library, a
wildcard of the file imports its package, and neither the file's own package nor another imported package that is known has the name.
Two of them stand beside a package that is not known (`org.elasticsearch.client`).

**What was lost.** No exact link in the Java of these projects. In the Kotlin of Toadie, Flow and Lettuce 13 exact rows on
types of Ktor and Exposed, and on what is reached through them, are candidates or gone: they stand inside a class that takes
over a type from outside. They were probably right, but nothing shows it. The other four projects are the same row by row.

**Cost.** GeoPulse took 5.7 to 6.3 s of processor time and 140 MB at the peak, against 5.9 to 6.1 s and 139 to 149 MB before, over three
runs each: no difference that can be measured.

## The history of real projects (2026-12-27)

A copy of a database with the three projects in it, upgraded and indexed twice in a Compose stack of its own (release
build). Other projects kept the machine busy, so the times are upper bounds.

| Measure | Toadie | Flow | Lettuce |
|---|---|---|---|
| Commits, merges among them | 1,218, 387 | 1,435, 546 | 1,286, 402 |
| Changes, those of merges among them | 10,766, 83 | 17,417, 287 | 13,493, 20 |
| Largest commit | 105 files | 1,570 files | 245 files |
| Phase `HISTORY`, first index | 2.0 s | 4.2 s | 1.2 s |
| The same, nothing new | 0.04 s | 0.14 s | 0.06 s |
| Reading alone, without a database | 0.4 s | 2.2 s | 0.7 s |

The counts are those of `git log`. All three histories take 13 MB, 8.5 MB of it `commit_changes`; the worker's container
peaked at 120 MiB.

**What the commits mean**, first read of all of them, on a machine that other projects kept overloaded (a load of 50 to
100, and the parser runs up to four times slower than on a quiet one), so these are upper bounds:

| Measure | Toadie | Flow | Lettuce |
|---|---|---|---|
| All commits read, two runs or more | 18 to 43 s | 48 to 86 s | 13 to 15 s |
| Modified Kotlin files compared | 2,145 | 3,103 | 2,104 |

With nothing new it takes 1 ms. The worker's container was seen at no more than 120 MiB, and both tables take 1.2 MB for
the three projects.

**What changed in each declaration** is told by the same reading, which had to be done anew for it (rules 2), with other
work on the machine:

| Measure | Toadie | Flow | Lettuce |
|---|---|---|---|
| All commits read | 9 to 16 s | 15 to 24 s | 15 to 16 s |
| Changes counted, two passes | 1.0 to 2.3 s | 0.8 to 2.8 s | 0.8 to 1.0 s |

The three projects have 60,361 pieces and 84,437 changes of them, 26 MB with their indexes. The worker's container was
seen at no more than 150 MiB. A repository that starts with one commit of the design size, some 1.4 million elements, is
over the limit of one commit and gets no numbers.

**Files that change together** (two runs of Lettuce and one of the others, on a machine with a load of 30 to 50):

| Measure | Toadie | Flow | Lettuce |
|---|---|---|---|
| Pairs | 2,035 | 2,064 | 2,299 |
| Counted and stored | 0.29 s | 0.29 s | 0.29 to 0.34 s |

A revision takes about 1.1 MB with its indexes, and the worker's container was seen at no more than 116 MiB. All 6,398
pairs, with their numbers and what the code has between them, are those of the script written before
(`model.md` section 4). With 200,000 pairs in a revision, made up for the test, the API answers
a page in 0.05 s and a search in the paths in 0.22 s. Counting a history at the size of the limits was not tried.

**At the size of the limits** only the tables were tried, with 200,000 generated commits and 5 million changes: 1.0 GB,
most of it `commit_changes`. Marking 5,000 commits took 1.2 s, so 2,000 go in one statement. A rewrite that leaves all
200,000 behind would hold the publishing transaction for most of a minute, in which the job and the repository cannot be
changed (calculated). The sweeper deletes such a history of a removed repository at some 1,700 commits a second. Asking
whether there is anything to sweep reads 8 pages. Written as a plain `EXISTS` it read 4,100, every two seconds, as soon
as one removed repository had nothing left. Reading a repository of that size was not tried. If it takes longer than 20
minutes, the next index goes on from there.

## Fan-in and fan-out (2026-12-27)

The same three commits, each indexed by the worker alone (3 GiB, PostgreSQL 18 with default settings in a container of
its own), on a machine with other work.

| Measure | Toadie | Flow | Lettuce |
|---|---|---|---|
| Claimed to published without them, 4 runs | 5.6 to 7.7 s | 6.2 to 11.0 s | 3.6 to 7.0 s |
| Claimed to published with them, 2 runs | 6.2 to 7.3 s | 6.6 to 8.0 s | 4.4 to 5.6 s |
| Peak memory without | 91 to 97 MiB | 120 to 121 MiB | 74 to 75 MiB |
| Peak memory with | 83 to 84 MiB | 116 to 123 MiB | 71 to 74 MiB |

The times differ within the spread of the runs. Peak memory with them is within a few MiB of that without on Flow and
Lettuce, and 7 to 14 MiB below it on Toadie, for which no cause was looked for.
The table was taken before getters on the line of their property were read as the property's (version 0.3.0). With
that, two runs each gave a peak of 100 to 112, 131 to 137 and 85 to 93 MiB, higher with and without fan numbers alike.

## Roll-ups and weights (2026-12-27)

`aleph.core.Rollup` on generated data, release build, one thread, arm64 container: 527,401 elements (12,201 of them a
library's), 30,000 files and 3,510,000 dependency rows given file by file, one row in five to the library. Twice each.
"Local" sends 10 rows in 100 anywhere in the repository, "uniform" all of them, which is the worst case for the sums.
Measured before a sum also counted its places in test code, which adds 8 bytes to each, and before fan-in and fan-out
were counted, which adds to each element and, while a file's rows are taken, to each row.

| Measure | Local | Uniform |
|---|---|---|
| Time: set up, take the rows, finish | 1.0 to 1.1 s | 1.2 s |
| Peak memory of the process | 449 MB | 501 MB |
| Of that, the elements handed in | 181 MB | 181 MB |
| Sums kept at the module, namespace and file levels | 3.98 million | 7.11 million |

Making the rows is not in the time, and nothing was read from a database or written to one.

## Declarations on real code (2026-12-27)

The Blood code over the committed tree of three projects, release build, on a busy machine. The parser tool ran first;
its time is separate.

| Measure | Toadie `3489ed58` | Flow `ca883a2b` | Lettuce `57b7c95b` |
|---|---|---|---|
| Kotlin files, MB | 643, 8.3 | 916, 9.6 | 461, 5.6 |
| Syntax nodes | 2.1 M | 2.4 M | 1.4 M |
| Elements | 17,643 | 23,794 | 11,788 |
| Parser tool | 1.4 s | 1.8 s | 1.1 s |
| Read and extract, assemble, check | 0.26 s | 0.34 s | 0.18 s |
| Peak memory of the Blood process | 38 MB | 48 MB | 21 MB |
| Findings of the checks, files with syntax errors | 0, 0 | 0, 0 | 0, 0 |

The counts of functions agree exactly with a count of `fun` in the source without comments and strings, and the names of
classes, interfaces and objects agree file by file. Thirty elements compared by hand with their source were right. Keys
needed a repeat number three times, all in Flow's tests: anonymous objects and local functions of one name.

## The worker running the parser (2026-12-27)

`apps/aleph-worker/parser.blood` with the real tool in the runtime image, under the worker's restrictions, release build,
on a machine with a load of 14 to 19. Batches of 50 files and 4 MiB, the defaults. The same element counts as above.

| Measure | Toadie | Flow | Lettuce |
|---|---|---|---|
| Parse and read the trees, wall | 2.1 s | 2.3 s | 1.3 s |
| Processor time of the tool | 1.5 s | 1.8 s | 1.1 s |
| Peak memory: worker, tool | 26, 11 MiB | 30, 14 MiB | 20, 15 MiB |
| Peak memory of the container, scratch files included | 37 MiB | 42 MiB | 32 MiB |

The size of a batch, in files, with a limit of 8 MiB (the better of two runs; worker memory includes what was
extracted):

| Files a batch | 1 | 10 | 50 | 200 | 1000 |
|---|---|---|---|---|---|
| Toadie, wall | 2.1 s | 1.6 s | 1.5 s | 1.6 s | 1.5 s |
| Flow, wall | 2.8 s | 1.8 s | 1.7 s | 1.7 s | 1.7 s |
| Flow, worker memory | 28 MiB | 27 MiB | 30 MiB | 43 MiB | 78 MiB |

So a start of the tool stops mattering at about 50 files, and memory grows with the batch, because a run's trees are
held until it ends. The worst case is a file of tiny nodes, about one for each byte: 16 files of 1 MiB gave the worker
47, 81 and 144 MiB at batches of 2, 4 and 8 MiB, the tool 180 MiB, and about 1 s of work for each MiB. A file that
takes the tool to its memory limit raises the container to 545 MiB, so the worker's container needs 1 GiB.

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

### What the queries need

So that they stay this fast:

- **Every statement planned for its values.** From the sixth run of a prepared statement PostgreSQL may keep one plan
  for every value, which knows neither the range of ids nor the size of an array, so the API's connections set
  `plan_cache_mode=force_custom_plan`. On 217,000 and 250,000 generated elements the FILE graph of 500 nodes took about
  10 ms with it and 20 to 40 ms without, and the places between two large modules took the same either way. While the
  statements of the places left the joins to the planner, the setting made such a read anything from twice as fast to
  twice as slow, depending on the data and on which module was the source.
- **Nothing that rests on the statistics of the revision.** PostgreSQL expects one row of a revision it has no
  statistics of (a failed `ANALYZE`, a restored dump), and would read a table again for every row joined to it. So the
  graph, the places, the lists of dependencies and the unresolved names hide the revision from the planner
  (`(SELECT CAST(... AS BIGINT))`), and where that is not enough probe one index for each row, `LATERAL (... OFFSET 0)`.
  At 400,000 elements in a revision loaded after the statistics were taken, most of the graph, places and dependency
  reads ran past their 5 s before; in this form the slowest took under 0.5 s.
- **A period is counted when asked, from the rows of each commit.** Its statements probe the large tables one row at a
  time and put what they count together by grouping, so that no plan rests on statistics, and each has 2 s. The list of
  elements and the code map count every element at once. Measured on generated data (2026-12-29, PostgreSQL in memory,
  the API's session settings): 20,000 elements with 42,000 piece changes took 0.3 to 0.5 s, and 0.8 to 1.9 s with tables
  that were never analyzed; 200,000 elements with 315,000 piece changes took 3 to 6 s, so such a list is refused
  (`period-too-slow`). Above 300,000 file changes it is refused without trying, a number chosen and not measured. Pairs
  of files took under 0.7 s for 10,000 of them. On Toadie, Flow and Lettuce (1,218 to 1,435 commits), over HTTP, a list
  of functions or the map took 0.23 to 0.36 s and the pairs under 0.08 s, whatever the period. Counted from 1970 on, the
  changes, fixes and unknown kinds of 12,196 elements of the three, the most changed first, were those the index stored.
- **No list of one end of a dependency to search.** PostgreSQL searches `IN (SELECT ...)` quickly only while it expects
  the list to fit `work_mem`, and past that reads the list for every row: with 270,000 elements as the target one read
  did not end in 5 s. So the places are read from the end whose range of ids is smaller, one probe for each element and
  one for each dependency. The cost follows the smaller end, however large the
  other is.
  A probe with a range at the other end is one range of pairs, `(source_id, target_id) BETWEEN (s, low) AND (s, high)`,
  and no equality beside it. With `source_id = s` and a range of `target_id`, PostgreSQL without statistics took the
  index by target and read the whole range for each of 7,502 sources: 1.4 s where it now takes under 0.1 s. With the
  equality beside the pairs, a target of 200,000 dependencies was read whole for 1,000 of them: 778 pages, not 15.
  `statistics_tests.blood` reads a revision of 23,000 elements under a limit of 0.6 s, without statistics, with stale
  ones and with a `work_mem` of 64 kB. The limit grows with the time a fixed piece of work takes on the machine
  (`testing.md` "Server"); queries and their pictures keep the API's own limits there.
- **The places are found once.** The totals and the page come from one statement, which holds the dependencies it found
  in PostgreSQL and sends only those two. Between modules of 500,000 and 1.35 million elements, in 2 million, a request
  takes 1.7 to 1.8 s, against 1.1 to 1.3 s for two statements with joins the planner chooses while its statistics are
  good. Found twice, with one probe a row, it took 2.7 to 2.9 s.
- **JIT off.** The planner cannot tell how many rows a range of ids holds, expects millions, and then spends 1 s
  compiling a query that runs for 0.6 s. The times above hold only with `jit=off` on the API's connections, which the
  API sets itself.
- **One index probe for each member.** For the declaration graph, join the members of the chosen declarations to
  `dependencies` through `LATERAL ... OFFSET 0`. A plain join scans the whole table: 2.5 to 3 s.
- **No join of a result with its own ranking.** Ranking the edges with a window function took the module graph from
  1.4 s to 70 ms; the planner had expected one row and compared every edge with every pair.
- **No sums for the declaration level.** Counted from the dependencies, its graph is inside the limit. Counted with
  plain joins it took 5 s.
- **Ranges of ids only for the repository.** An external element is walked by `parent_id`.
- **The key first, then the conditions.** A query looks up an element it found by the primary key in a subquery of its
  own and applies the conditions outside it. With the category among them, PostgreSQL, without statistics of the
  revision, took the index by category and read every element of it for each id: on the 23,000 elements of
  `queries/repository_tests.blood` a query then ran past 1.5 s.
- **An element by its keys is the identity index and nothing else.** `locateElement` probes `uq_elements_identity` for
  the file, then for the element, with the revision hidden and the kind joined outside (`OFFSET 0`). With the revision
  in plain sight, a revision loaded after the statistics were taken got another plan. A test in
  `elements/repository_tests.blood` reads the plans without statistics, with stale ones and with fresh ones.
- **The ids of a query's result go back as one array, read in one pass.** The page of them takes `id = ANY(...)` on the
  primary key, not one probe for each id. The history that sorts a page is a plain join by its primary key. Measured below.

### Reading what was measured (2026-12-27)

One revision of 400,000 generated elements (200,000 callables, 31,000 rows of measures) beside one of 4,000, on a
throwaway database in memory, through the API with its session settings, on a machine with a load of 13 to 16. Two runs
each. "Unknown" is the large revision loaded after the last `ANALYZE`.

| Read | Analyzed | Unknown |
|---|---|---|
| "Hardest to read": callables outside tests by `-cognitive` | 28 to 40 ms | 140 to 210 ms |
| The same, page 500 of 100 rows | 130 to 170 ms | 240 ms |
| Ascending by `cognitive`, which no index serves | 55 to 85 ms | 280 to 290 ms |
| The same, page 2,000 | 105 to 145 ms | 400 to 430 ms |
| Types by `-fanIn` or `-fanOut`, and ascending | 10 to 30 ms | 135 to 270 ms |
| `getRevision` | 25 to 30 ms | 30 to 40 ms |
| `getElement` | 2 to 4 ms | 0.3 to 0.7 s |

No index is missing for these. One element of a revision without statistics is slow in the walk up to its ancestors,
which takes 0.5 s of it; the reads of the measures take under 50 ms each there. `getRevision` was timed while it also
counted unrelated parts, which the API no longer answers.

### Queries of the query language (2026-12-28)

A copy of the index of Toadie, Flow and Lettuce (27,698, 34,078 and 20,875 elements) in a throwaway database in memory,
each query run by `aleph-api query`. The median of five runs after a first one, in ms, with the limits of 300,000 rows and
2 s. The first run took at most 40 ms more.

| Query | Toadie | Flow | Lettuce |
|---|---|---|---|
| Types up to 3 steps from the most depended-on type | 32 | 21 | 33 |
| Types that call a `..Repository` and are no `..Service` | 5 | 5 | 5 |
| Hard callables that change often | 3 | 4 | 3 |
| Callables that nothing calls | 22 | 23 | 16 |
| Callers up to 5 steps from a hard callable | 7 | 8 | 7 |
| Module to module; package to package | 45; 29 | 54; 33 | 32; 26 |
| Every type that calls a type | 142 | 165 | 81 |
| Types that depend on each other | 328 | 427 | 210 |
| Callables a module calls that do not call it | 326 | 392 | 196 |
| Every pair of types up to 3 steps apart | refused | refused | refused |

Two generated revisions of 392,640 elements and 3.2 million dependencies, one analyzed and one the statistics do not know.
The two took about the same.

| Query | Analyzed | Unknown |
|---|---|---|
| Types 1, 2 and 3 steps from an ordinary type (23, 750, 16,065 elements) | 6, 20, 375 | 6, 22, 402 |
| Hard callables that change often (13,935) | 79 | 79 |
| Callables that nothing calls (5,251) | 517 | 491 |
| Packages and the hard callables in them (18,335) | 174 | 187 |
| Types near a type with 370,000 incoming dependencies, even 1 step | refused | refused |
| Module to module, package to package, any question with no narrow end | refused | refused |

The generated code depends on everything at random, so it is harder than real code of that size: its sums by file are three
quarters of its dependencies, against a quarter in the three projects. Whether a large real repository answers between
packages is open until one is indexed.

- **Start at the narrow end.** The callers of hard callables took over 2 s from the side of the callables, and 8 ms from
  the hard ones.
- **The time limit holds.** The largest statements a query could give, 0.5 MB, ended within 30 ms of it.

### The page of a query's result (2026-12-28)

`queryElements` with the largest result there is, 300,000 ids, from one revision of 303,000 generated elements beside
another like it, each callable with a row of history, on a throwaway database in memory with the API's session settings,
on a machine with a load of 10 to 16. Analyzed or not made no difference. Ranges of two runs each, in ms.

| Read | Time |
|---|---|
| The query, `MATCH (f:callable) RETURN f` | 800 to 1,000 |
| The counts | 180 to 250 |
| A page by id, name, qualified name or cognitive | 190 to 290 |
| Page 2,000 of 100 rows by `-name` | 330 to 390 |
| A page by changes, hotspot or recent reaching | 530 to 800 |
| The whole request, sorted by id | 1,070 to 1,560 |

The statement of the counts has 600 ms and that of the page's rows 1 s, which the history sorts need. With one
`LATERAL` probe for each id the counts and a page by name took 430 to 510 ms and a page by history 1,000 to 2,000 ms.
The largest of the three projects above has 34,078 elements, a ninth of this.

The page by history was timed with the elements and their history put beside each other and grouped by id. It is a plain
`LEFT JOIN` now, which is simpler and no slower. In `psql`, on the same data at a load of 7 to 10, the join took 200 to
230 ms with statistics (a hash join) against 330 to 420 ms for the grouped form, and 380 to 460 ms without (a probe of
the primary key for each element) against 360 to 390 ms.

### Groups by coupling (2026-12-28)

Grouping, naming, writing and analyzing took 362 ms on Toadie, 94 ms on Flow and 90 ms on Lettuce in the real worker, of
jobs of half a minute. The grouping alone, both sizes together, took 15 to 35 ms on each, about 0.5 s on a generated
project of 11,000 files with 114,103 uses, and 0.7 to 0.9 s where those files use each other at random.

The API answered 690 to 933 files in 24 to 37 ms, with 234 to 322 KB. On a generated revision of 400,000 elements with
11,112 files and 216,680 ties, asked for its 5,000 most connected files, counting them took 67 ms, the files 22 ms and
the ties 25 to 34 ms, with and without statistics.

### The picture of a query's result (2026-12-28)

`queryGraph` with `limit=500`, on one generated revision of 306,032 elements (2 modules, 30 packages, 3,000 files, 3,000
classes, 300,000 functions) with 4,001 external ones, 1.5 million dependencies and 311,611 sums by file, on a throwaway
database in memory, in a test build, on a machine with a load of about 3. The whole request, once never analyzed and once
analyzed, in ms. Rows are those the edges were made from; deep is how many nodes hold one id at most.

| Nodes | Deep | Rows | Request |
|---|---|---|---|
| 2 modules | 1 | 308,611 sums | 340 to 360 |
| 500 of 3,000 files | 1 | 10,959 sums | 45 to 70 |
| 500 of 3,000 types | 1 | 159,259 dependencies | 360 to 480 |
| 500 of 108,920 callables | 1 | 664 dependencies | 290 to 390 |
| 500 of 6,033 modules, packages, files and types | 2 | 76,097 dependencies | 190 to 220 |
| 500 of modules and types, the modules among them | | over 400,000 dependencies: no edges | 590 to 780 |

- Given to the pairs of nodes in Blood, 160,000 rows take 30 ms. Read and decoded, 309,000 sums take 310 to 330 ms and
  159,000 dependencies 300 to 420 ms, so the cap of 400,000 rows is not far from what the 600 ms of the statement allow.
- The counts and the choice of the nodes pass over the whole result: 50 to 60 ms each at 109,000 elements, and the
  counts 180 to 250 ms at 300,000 (above).
- A repository of the design size has more sums by file than the cap, so the picture of its modules would come without
  edges (`BACKLOG.md`).
- The 500 nodes themselves were read in 1.3 s on a revision without statistics of its own: joined to their files,
  PostgreSQL read the whole revision for each. Each file is now looked up by itself, 5 ms (`elements_of`, which
  `getGraph` and the code map use too).

**What the mapping costs at its worst.** It never waits, so no timeout ends it (`blood.md`), and what a row costs grows
with the square of how deep the nodes nest: 250 functions one inside another, twice, with calls between the innermost,
make 62,500 additions for each row. So it counts its work and gives up at 15,000,000 units (`MAX_MAPPING_WORK`), and the
picture comes without edges. Measured in memory in the release build that serves, under a load of 7 to 26:

| Step | Bounded by | At its worst |
|---|---|---|
| Which nodes hold each stretch of ids | the work limit; 500 nodes and 100,000 external ids | 1 ms for two chains of 250; 100,000 external ids 15 ms (test build). Its lists hold at most 15,000,000 numbers, 120 MB |
| Rows of the same stretches added up | 400,000 rows | 40 to 50 ms (310 ms in a test build) |
| Given to the pairs of nodes | the work limit, a unit taking 3 to 16 ns | under 250 ms |
| Pairs put in order | 250,000 pairs | with the two steps before, 70 ms for 239,000 pairs from 400,000 rows |
| The answer written | 5,000 edges of at most 27 counts each | 7.9 MB in 5 ms (23 ms in a test build) |

400,000 rows between 504 nodes that nest five deep, every stretch another, take 5,300,000 units and 80 to 90 ms in all.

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

## Names bound by the Blood code (2026-12-27)

The same comparison, run over the references the Blood code binds. The rules were developed on half A of Toadie's files;
Toadie's numbers here are half B. "Found" counts exact and container edges, as the prototype's table above does, unless
a row says exact only; containers have rows of their own. The prototype's numbers on the same truth are in brackets. The
three projects are by one author and do not cover overload sets, sealed hierarchies, wildcard imports or generated code
([model.md](model.md) "What syntax cannot see").

| Measure | Toadie | Flow | Lettuce |
|---|---|---|---|
| Calls marked exact that are right | 99.9% | 100.0% | 100.0% |
| Dependencies between classes that are right, without what bytecode cannot show | 99.9% | 100.0% | 100.0% |
| Dependencies between classes found | 91.4% (87.9) | 89.4% (86.7) | 91.8% (83.5) |
| Dependencies between classes found, exact only | 91.1% | 89.2% | 90.9% |
| References marked container | 1,778 | 1,237 | 1,632 |
| Container calls and reads the bytecode shows inside the target, elsewhere, not at all | 315, 0, 107 | 332, 0, 219 | 759, 0, 501 |
| Calls between declarations found, exact only | 95.1% (91.0) | 94.4% (90.6) | 94.1% (78.5) |
| Reads between declarations found, exact only | 91.4% (83.3) | 91.0% (78.0) | 93.5% (81.6) |
| Reads marked candidate that are right | 100.0% | 97.7% | 100.0% |
| Dependencies between packages found, with candidates | 100% | 100% | 100% |
| Calls unresolved: receiver unknown, not found | 18%, 3% | 24%, 3% | 23%, 1% |
| Reads unresolved: receiver unknown, not found | 8%, 1% | 9%, 1% | 8%, 0% |

**What the bytecode does not confirm** was traced on the three projects, and in each case it is the comparison that
cannot see it:

- 61 reads of a property that the class's own header declares, from that header, an initializer or a setter: the compiled
  code reads the parameter or the field.
- 13 enum entries listed as conditions of a `when`, which compiles to a table, and one read of the property of a value
  class, which is the value itself.
- Five calls of Toadie of an overload that takes a value class, whose compiled name the comparison does not read, and one
  local class.

Counted by line, exact calls are confirmed less often with the library data than without: 99.5% against 99.7% on Toadie,
99.8% against 99.9% on Flow, 99.6% against 99.9% on Lettuce. All that was added is of one sort: a call that the data
made certain, inside a statement of several lines, to which the compiler gives the number of a later line of that
statement. The bytecode has the same call in the same declaration.

**What being sure costs.** Nothing shows what a function passed to something from outside receives, so a member of a
surrounding type is a candidate inside it. Such functions are much of the code of a Ktor or database project. A wildcard
import from outside is the second cost: it comes before the names a language gives without an import.

**What the library data gives back** ([plugins.md](plugins.md) "What a language tells of common libraries"), measured
before and after on the same files, with the precision of exact calls and classes unchanged:

| Measure, exact only | Toadie | Flow | Lettuce |
|---|---|---|---|
| Calls between declarations found | 87.8% to 95.1% | 88.6% to 94.1% | 65.8% to 93.9% |
| Reads between declarations found | 87.5% to 91.5% | 86.4% to 91.0% | 78.8% to 93.6% |
| Dependencies between classes found | 87.9% to 91.1% | 86.9% to 89.2% | 82.0% to 91.0% |
| References marked candidate, all files | 14,363 to 2,040 | 18,636 to 2,406 | 9,321 to 1,088 |

The keys of `attributes[Key]` and the wildcard imports took Lettuce's calls from 65.8 to 76.5%; the receivers of
routes, transactions, tables and test applications did the rest. The types were chosen from what these three projects
miss, so a project on other libraries gains less. A file that has a wildcard import of a library the data does not read
keeps its names unsure on such a receiver: here that is 37 references of some 306,000 certain ones, all in the metrics
set-up of the projects.

Guessed types are the third: an unfollowed smart cast, the result of an operator, a receiver from a function that only may
be called ([plugins.md](plugins.md) "The lookup order"). With them, 0.1 to 0.6% of the exact references inside the
repository and 0.2 to 0.3% of those outside became candidates, at the same measured precision. Doubting every name inside
a function passed to a call that only may be what is called would cost Flow 3 points more of the reads found, for names
that a guessed receiver does not have.

A container is now claimed only on the grounds [plugins.md](plugins.md) "The lookup order" gives. Before that, the same
projects had 2,060, 1,397 and 1,739 references marked container, and the bytecode showed 6, 15 and 1 of their calls and
reads landing elsewhere (26 on Toadie's half A, on which the rules were developed; now 3, which are calls on anonymous
objects that the bytecode names after their base class). The exact links did not change, so neither did their precision
or what they find.

No reference of the three projects ended as `TooMany`. The calls here do not include instantiations, whose targets are
nearly always known.

Comparing with the compiled classes found two rules that the prototype had and the first Blood version had not, or had
only in part:

- A read on a receiver that nothing shows stays unresolved, and a read never names an extension function. Without this,
  71% of Flow's candidate reads were right.
- A property written with a type parameter has what the receiver shows for it, as a function's result has.

### Getters on the line of their property

The figures above were measured while a getter written on the line of its property (`val port: Int get() = ..`) was
read as code of the type or file around: its references named that as their source, a property without a written type
got none from it, and an extension property's receiver was not implicit in it. Kotlin plugin 3 reads it as it reads one
written further down. Measured 2026-12-27 on the same three projects, reference by reference before and after; the
comparison with the compiled classes was not run again.

| Measure | Toadie | Flow | Lettuce |
|---|---|---|---|
| Getters on the line of their property, of all getters and setters | 155 of 172 | 132 of 155 | 38 of 66 |
| References that changed their source, now the property | 335 | 366 | 100 |
| Places of dependencies that moved with them | 330 | 343 | 93 |
| References that gained an exact link | 687 | 121 | 70 |
| Exact places, before and after | 198,459 to 199,146 | 229,877 to 229,998 | 138,533 to 138,603 |
| Exact links lost | 0 | 0 | 0 |

Most of what is gained is outside the accessors: what reads a property now has the type its getter shows. No element and
no score of complexity changed.

### Time and memory

Release build on a busy machine; the parser tool's time is not included. Pass 1 reads, extracts and checks every file;
pass 2 reads each again, binds and checks its names.

| Measure | Toadie | Flow | Lettuce |
|---|---|---|---|
| Elements, references | 17,643; 225,335 | 23,794; 264,013 | 11,788; 164,344 |
| Pass 1, pass 2 | 0.34 s, 0.68 s | 0.40 s, 0.77 s | 0.22 s, 0.43 s |
| Peak memory | 52 MB | 75 MB | 43 MB |

Generated repositories, uniform and with more cross-file names than real code:

| Files | 5,000 | 20,000 | 50,000 |
|---|---|---|---|
| Elements, references | 140 k, 0.46 M | 560 k, 1.8 M | 1.4 M, 4.6 M |
| Parser tool | 5 s | 23 s | 60 s |
| Pass 1 | 1.0 s | 4.8 s | 11 s |
| Assembly and symbol table | 0.2 s | 1.0 s | 2.2 s |
| Pass 2 | 2.6 s | 9.1 s | 24 s |
| Peak memory | 270 MB | 1.1 GB | 2.7 GB |

Time and memory grow with the files and no faster: about 2 KB of peak memory for each element. **At the size we design
for, the worker needs some 3 GB** for this part alone; the whole job probably needs more.

### The whole job at that size (calculated, not measured)

The whole pipeline (parser, both passes, roll-up and writes) is measured up to about 1,000 files: Flow, with 916 files
and 26,680 elements, peaked at 109 MiB in the worker's container. At 50,000 files two figures measured apart add up:

| Part, at 1.4 million elements | Memory | From |
|---|---|---|
| Elements, symbol table and resolution | 2.7 GB | the generated repositories above |
| The roll-up's own lists and sums | 0.7 to 0.85 GB | "Roll-ups and weights": 449 to 501 MB, less 181 MB of elements, at 527,000 elements, scaled by 2.7 |

That is **about 3.4 to 3.5 GB**, against the 3 GB the worker's container has, and the parser tool (180 MiB at its worst
measured) and the scratch files count against the same limit. The resolver of the measurement was an earlier one, and
the sums were measured without their count of test code, which adds 8 bytes to each. A job that passes the limit is
killed late in the second pass, and after four attempts ends as `RETRIES_EXHAUSTED`.

### Hostile files

390 files and 13 MB written to be expensive: expressions and types thousands deep, 5,000 overloads of one name, 300
declarations of one name, cycles of aliases and supertypes, 64 types of one name with 64 constructors of 64 parameters.
No file takes more than 0.6 s to resolve and nothing traps. A first version took 6 s for one file (hundreds of companions
of one type) and 8 s for the run; the bounds in [plugins.md](plugins.md) brought that to 3.5 s.

### How to measure it again

Class files do not show constants, inline functions and erased types. Compared with them directly, even a perfect tool
seems wrong in 3 to 6% of the class dependencies and 6 to 11% of the package dependencies. So precision is counted without these three, or with the inline functions
read from the class files' source maps.
