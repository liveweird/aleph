# Persistence

PostgreSQL 18. `server/pkg/aleph/store` owns the connection settings and the whole schema.

## Migrations

- `migrations()` in `schema.blood` lists them, oldest first. Versions start at 1 and rise by one.
- They go forward only. Never edit one that has been released: `sql.migrate` stores a checksum per version and the API
  refuses to start when it differs. Add a new migration instead.
- The API is the only migrator and runs before it listens. The worker waits for `is_current`.
- Each migration runs in its own transaction, so a script cannot contain transaction control or
  `CREATE INDEX CONCURRENTLY`.
- `/readyz` answers 503 until the schema is up to date.
- A migration runs under the statement limit of every connection, 5 seconds. Building an index or changing the type of
  a column on a filled table takes longer: such a script starts with `SET LOCAL statement_timeout = 0;`, which holds for
  its own transaction only (`schema_tests.blood` tries it). The other way out is for the tables of migration 6: all they
  hold is derived from Git, so a migration can drop and recreate them, and the repositories are queued again.
- Migration 7 (`measures_tables.blood`) is the first over filled tables. It adds nullable columns, so no row is
  rewritten, and builds three indexes over what `elements` holds. On the rows of Toadie, Flow and Lettuce it took under
  0.15 s for 123,000 elements, and 2.5 s for the same rows made into 2.09 million, with 243 MB of new indexes. An
  upgrade with `make up` while a job ran stopped the old worker, migrated, and the job was taken up again. A migration
  also waits at most 2 seconds for a lock: where something holds one longer, the API ends, is started again and tries
  anew.
- A table migration has a file of its own; `worker_heartbeats` is still in `schema.blood`. `schema_tests.blood` pins
  the SHA-256 of every migration, so a new one adds a line there.

## Accounts

`users.email` holds the form that `canonical_email` returns (`security.md`) and is unique among active accounts. The
repository takes that form and does not convert. Accounts are never removed: `marked_as_deleted` hides them, so every
query says which rows it means.

Whatever demotes or deletes an account first locks every active administrator row, in id order, with
`FOR NO KEY UPDATE` (`lock_administrators`). That makes such changes happen one at a time. `FOR NO KEY UPDATE` does not
hold up the sessions that refer to those rows.

A list filter matches with `strpos(lower(column), lower(value))`, which takes the value literally. Only fixed text
reaches `ORDER BY`.

## Sessions

`sessions` holds the SHA-256 of each token, never the token, with the account's `auth_version` at sign-in. Instants are
Unix epoch milliseconds. Rows past `expires_at` are deleted when a session is opened.

## Repositories and index jobs

The API writes `repositories` and queues `index_jobs` (`apps/aleph-api/repositories/repository.blood`); the worker
claims them (`apps/aleph-worker/jobs.blood`, `indexing.md`). A `location` is relative to the mounted folder, and `.` is
the folder itself. A removed repository is only marked: the unique indexes on `lower(name)` and `location` hold among
active rows.

`repository_candidates` is the last scan and nothing older: the worker deletes all rows and inserts what it found in one
transaction, so a reader sees one whole scan. Read it without a row lock. A locking read waits for that transaction and
then finds no row.

`index_jobs` is Flow's `sync_jobs` queue without priorities and streams. At most one job per repository is `PENDING` or
`RUNNING`, a `RUNNING` job must have `lease_owner` and `lease_until`, or nobody could take it over, and a job has
`finished_at` exactly when it is neither. Registering a repository queues its first job in the same transaction. Removing
it cancels the open one: a `PENDING` job becomes `CANCELLED`, a `RUNNING` one gets `cancel_requested_at` for its worker
to act on. `phase`, `files_done`, `files_total` and `current_path` are its progress, in the phase `HISTORY`
`commits_done` and `commits_total` instead, `running_ms` its running time, and
`revision_id` the revision it builds: it is the published one only once the job has `SUCCEEDED`.

The API asks for a job under the repository's row lock, so two requests end up with one job. It cancels under the job's
row lock, so no worker claims or ends the job in between. Its reads give `phase` only for a `RUNNING` job, `revision_id`
only for a `SUCCEEDED` one and the error columns only for a `FAILED` one. A repository's latest job is the one with the
highest id, which is the open one if there is one.

Migration 14 (`source_control_tables.blood`) adds where a repository is hosted. Its comment lists what a writer has to
keep. `source_choice` is `DETECTED`, `SET` or `NONE`; a repository that was there before is `DETECTED` with no address
until its next index. `source_url` and `source_host` are an administrator's, both there exactly with `SET`, and the API
writes them with the choice (`set_source_setting`).
`detected_source_url` and `detected_source_host` are the worker's, written when a revision is published and whatever the
choice, so a choice outlasts every index. A `*_host` column is the family of the hosting (`GITHUB`, `GITLAB`,
`BITBUCKET`, `GITEA`), not a host name, and NULL for a host of no known family. The checks on the two addresses repeat
`aleph.core.web_address`: change both together, or a job fails on what one passes and the other refuses.

## Revisions

- At most one revision of a repository is `BUILDING` and one `READY`; two partial unique indexes hold it.
- A revision is readable when it is `READY`, or `DISCARDED` with `indexed_at`. A `BUILDING` one is half written, a
  `DISCARDED` one without `indexed_at` was given up half written, and a `SWEEPING` or `SWEPT` one has lost rows: none
  of these is ever served. A reader starts from `repositories.current_revision_id`.
- A reader of what a revision holds asks whether it is readable in the statement that reads the rows
  (`readable_revision`, `aleph-api/revisions/repository.blood`). A check before or after it lets a revision that is
  published or swept in between be served half full.
- The status only moves forward, `SWEEPING` is committed with the first delete, and a published revision's rows never
  change. So statements that each found it readable have each read all of them.
- What reads the elements, dependencies and unresolved names of a revision takes several statements. It asks once, as
  the first read of one `REPEATABLE READ` transaction (`one_snapshot`), where every later statement sees the moment of
  that check.
- The sweeper takes a revision's row with `FOR UPDATE SKIP LOCKED` and holds it while it deletes, so two workers never
  work on one. It deletes large rows only: the revision, `revision_counts` and `revision_components` stay.
- `files` has no foreign key, like every large table. Its paths sort by bytes (`COLLATE "C"`).
- `revision_counts` holds `(metric, key, value)`: `files` by status, `no_language` and `without_references` (the files
  read in the first pass and not in the second; a file of data has nothing to read in the second and is not counted), `skipped` by reason, `unlisted` by reason, `plugin` by id,
  `bytes`/`read` and `lines`/`read`; `elements` by category (external ones are not in it); `dependencies.exact`,
  `dependencies.container` and `dependencies.candidate` by dependency category; `resolution.references` and one
  `resolution.<outcome>` for each outcome, by dependency kind; and `analysis`/`passes`, which only a revision whose
  declarations were read and names bound has; `notes` and `faults` by reason; and `cognitive.product`, `cognitive.test`
  and `cognitive.generated` by score, with the number of callables that have it (`model.md` "Complexity"). A count that would be zero has no row,
  except `no_language`, `bytes` and `lines`. The API leaves `elements`, `dependencies` and `resolution` out of a
  revision with neither the mark nor a sum.
- The reasons of `notes`, what could not be read or was left out, are `PROJECT_FILE_UNREAD` (a build file over 1 MiB,
  for one), `BUILD_NOT_FOLLOWED` (lines of settings files and poms), `DEPENDENCIES_NOT_READ`, `SETTINGS_READS_CUT` (a framework stopped at
  one of its bounds, so reads of settings are missing), `WIRING_CUT` (the same of injections), `JOINS_CUT` (the same of what
  joins the tables), `STATEMENTS_CUT` (the same of what reads and writes them), `QUERY_NAMES_UNTOLD` (names in the texts
  of queries that lead to no one table, once for each file with its number), `QUERY_TEXTS_CUT` (calls and values of
  annotations past the most texts that are read of one file), `PATH_CONSTANTS_CUT` (files with a path of an
  endpoint that a constant gives and that was left for a bound: more than 1,024 files with such a path, 4,096 constants
  held or asked, 1,024 files of constants in a round, more than three constants of other files one after another, 64
  parts of one constant, 1,024 parts of one text across files, or more texts than one file is read for; and files that
  could not be read again as they were. Not counted: a text over 256 bytes, more than four constants one inside another
  in one file, and what a syntax error, a circle or a name that is not linked exactly keeps from being read), `WAYS_CUT`
  (endpoints that were not followed to their tables, were followed no further than the most callables, or lead to a
  table by a way that is not kept, each counted once) and `PLATFORM` (the rest of what a
  platform says, such as files in no source set). Those of `faults`, the mistakes of a plugin, say which check found
  them: `FILE_FACTS`, `ELEMENTS`, `RESOLUTION`, `DEPENDENCIES` and `TREES`. The lines themselves are not stored or
  logged, since they name files. The API does not serve either.
- Whoever locks both a repository and its job takes the repository first.
- A statement ends after 5 seconds (below), so rows are inserted 500 at a time and deleted 5000 at a time.

## What a revision found

Migration 6 (`results_tables.blood`) holds `kinds`, `elements`, `dependencies`, `dependency_rollups` and
`unresolved_references`. The index job writes them into its `BUILDING` revision (`apps/aleph-worker/results.blood`):
dependencies and unresolved names during the second pass, then elements, roll-ups and counts. Each batch is one
transaction, fenced on the claim. The large tables have no foreign keys, and every index starts with
`revision_id`, the name search apart. The migration's comment lists what a writer has to keep. The queries depend most
on this: element ids are dense, and those of the repository are in pre-order, so that the elements inside `id` are
`id + 1` to `last_id`. `size` counts fewer where a framework declares elements in between. External elements follow them
and have no such range, so their `last_id` is NULL.

Migration 7 adds what is measured on an element: `elements.cognitive`, `cognitive_in_passed`, `fan_in`, `fan_out`,
`fan_in_possible` and `fan_out_possible`, and the table `element_measures`, which has a row only for an element that
there is something to list for: code of its own that adds points, or two parts. The index job writes the six columns
with each element, after the sums, and the rows of `element_measures` as it reads the files of the second pass. Nothing
writes the columns for parts yet: unrelated parts are held back (`model.md` §5). NULL in any of these is "not measured"
and never 0; a revision made before keeps NULL. The migration's comment lists what a writer has to keep.

Migration 13 (`groups_tables.blood`) adds the groups of files that use each other: `file_groups` and
`file_group_members`, both once for each `grain`, and `file_ties`, the strongest ties of each file for the picture. The
index job writes them after everything else (`apps/aleph-worker/groups.blood`) and the component `groups` last. **Only
that component says the rows are whole:** a job whose grouping failed can leave some behind, so every reader asks for it.

Migration 15 (`ways_tables.blood`) adds where each endpoint leads (`model.md`, "From an endpoint to its tables"):
`way_starts`, a row for each endpoint that was followed; `way_ends`, one for each endpoint, table and access; and
`way_steps`, the callables on the ways that are kept, which hold ids of elements and no text. An end whose way is not
kept has no `step`. The index job writes them after the groups (`apps/aleph-worker/ways.blood`) and the component `ways`
last, with the version of the rules. As for the groups, **only that component says the rows are whole.** An endpoint of
such a revision with no row in `way_starts` was not followed, and one with a row and none in `way_ends` leads to no
table that was found. A revision from before has no component and is shown so once it is indexed again.

The API answers what is measured (`apps/aleph-api/measures`). Whether a revision was measured is asked of its roots: one of the
repository has a `cognitive`, or the second reading took no file. Fan numbers were counted where such a root has a
`fan_in`.

The API connects with `jit=off` and `plan_cache_mode=force_custom_plan` (`indexing.md` says why).

`elements.connections`, which leaves out what test code writes (`model.md`), is what a graph chooses its nodes by. A roll-up row with `source_id` = `target_id` is a sum inside
one element: every query of a graph or a list leaves it out.

The lines where a dependency is written are an array on its row, at most 20 of them; their file is the source's. There
is no table of places, and `unnest` gives one row for a line.

## The history

Migration 8 (`history_tables.blood`) holds `commits`, `commit_parents`, `commit_co_authors`, `commit_people`,
`history_paths` and `commit_changes`. A commit never changes, so they belong to a repository and not to a revision: a
revision that is swept takes none of them along. The migration's comment lists what a writer has to keep.

- **What a reader may see:** only with `revisions.history` = `COMPLETE`, and then the commits of the repository with
  `id <= history_upto` and `unreachable_since IS NULL`. What lies above was added by a job that has not published.
- **Only through the `READY` revision**, asked for in the same statement. The marks are those of the last history that was
  published. The revision before it can still be read for ten minutes, but after a rewrite its own history is gone.
- The ids of parents are lower than those of their children, and a stored commit has all its parents. So the sweeper
  deletes whole commits, the youngest first, and the marked ones of a repository all or none: only when the youngest
  mark is ten minutes old, no job of the repository runs, and no commit is there that a job stored without publishing a
  whole history. Such a commit may descend from a marked one. The next whole history settles it. For a repository that
  never gets one, such as one over the limits, nothing is swept until it is removed.
- The sweeper locks the row of the repository, and a job waits for that lock before it looks at the commits.
- A history over the limit of all changes leaves the commits stored that fitted in, and nobody may read them.
- `commit_people` holds names and emails: personal data, which a dump then holds too. They go with a removed repository;
  those of a commit that was rewritten away stay until then, as do its paths.
- Content ids are kept before and after each change, so exact renames can be found, and lines counted, without walking
  the history again.
- The rows can be made again from Git. A change to what is stored may drop them in a migration.

Migration 9 (`readings_tables.blood`) holds what the commits mean, by our rules and not by Git's word: `commit_readings`
has the kind of a commit and the version of the rules, `change_readings` what changed in a file and where a renamed one
came from. A change without a row was not compared. The sweeper deletes them with their commits.

- A commit's readings are replaced as a whole when `HISTORY_RULES` rises (`readings.blood`). Raise it whenever the rules
  would find something else in the same commit.
- A revision says that all its commits were read by one version of the rules with the component `history_rules`; without
  it, no sum of them is served. The sums are in `revision_counts`: `commits.kind`, `changes.nature`, `history.renames`.

Migration 10 (`pieces_tables.blood`) holds what each commit did to the declarations of the source files, and what that
comes to for the elements of a revision. Its comment lists what a writer has to keep.

- `pieces` names a declaration by its path and local key (`plugins.md`, "Keys"), and a file by an empty key.
  `piece_changes` says for a commit which were added, changed, removed or moved, and from where. Both belong to the
  repository. They come and go with the commit's row in `commit_readings`, whose `piece_changes` is their number: `NULL`
  means that the commit was not read for them.
- `element_changes` (the counts) and `element_pieces` (what an element was called before, and from which commit to
  which) belong to a revision and are swept with it. They count only with the component `changes`. An element of a
  framework has a copy of the counts of what it sits in and no piece: who lists its commits asks for those of its parent.
- **An element without a row in `element_changes` was not measured**, which is not 0.
- Migration 9's `HISTORY_RULES` covers these rows too. `CHANGE_RULES` (`frequency.blood`) is the version of the counting:
  raise it when the same rows would give other counts.
- A commit can have half a million of them, so the sweeper takes a commit's in steps of 5,000, each a transaction. The
  commit's reading goes with the first, so a commit that is reached again in between is read again.

Migration 11 (`co_changes_tables.blood`) holds the files that keep changing together. Its comment lists what a writer
has to keep.

- `co_changes` has a pair in each row, and its `id` is its rank, so the primary key gives the list in order.
  `co_change_commits` has the counted commits of each file in a pair: those behind a pair are the ones both files have.
- Both belong to a revision, are swept with it, and count only with the component `co_changes`. How many commits were
  counted, and how many pairs were left out, is in `revision_counts` (`co_changes.commits`, `co_changes.pairs`).
- `dependency` is `NULL` where it cannot be told. The API says `UNKNOWN`.
- `CO_CHANGE_RULES` (`co_changes.blood`) is the version of the counting: raise it when the same history would give other
  pairs, or set others aside.

Migration 12 (`reach_tables.blood`) holds how many others a change reached (`model.md` section 3). Its comment lists what
a writer has to keep.

- `element_changes` gets `reaching`, `recent_reaching` and `reached`. NULL in the first two is not measured: a revision
  counted before has it everywhere, although it has the component `changes`. `reached` is NULL too where no change
  reached many.
- There is no index for sorting by them. The API's lists start from `elements`, so none on this table would be used, and
  sorting 10,000 files among 200,000 elements took 11 ms.
- `element_reach_commits` has the changes that reached many, and `element_reach_files` what the changes of a file went
  along, from its functions and values to the files. Reading the second from the dependencies when asked takes 12 to
  17 ms on the three projects, but would put the rule a second time, as SQL, into the API.
- In `element_reach_files` the row whose member is the file itself counts the commits that reached the other file. It is
  not the sum of the others: one commit can modify two functions that the file uses.
- Both belong to a revision and are swept with it. An Aleph older than 0.7.0 that runs on this schema after a rollback
  does not know them, so the rows of a revision that it sweeps stay. They are few.

### Name search and `pg_trgm`

Element names are searched through a trigram index, so the database needs the extension `pg_trgm`. The migration
creates it in the schema `public`.

- The PostgreSQL image ships it, and it is a *trusted* extension: a role that may create objects in the database
  (`CREATE` on it) may create it, without being a superuser. A database Aleph does not run needs the contrib package.
- Where someone already installed it in another schema, the migration fails on `public.gin_trgm_ops`.
  `ALTER EXTENSION pg_trgm SET SCHEMA public` puts it where Aleph looks.
- A dump holds `CREATE EXTENSION` and the index definition, not the index: the server that restores it needs the
  extension, and builds the index again. `pg_upgrade` needs the extension in the new installation too.
- Names are stored in byte order (`COLLATE "C"`), so a new C library changes no sort order. The search folds case with
  the database's own collation, because `"C"` folds ASCII letters only; the query has to say `COLLATE "default"`, or it
  does not use the index. After a change of locale or C library, `REINDEX INDEX idx_elements_name_trgm`.

## Database tests

A test tagged `db` works in a schema of its own, `t_<name>`, because all of them share one database. It adds
`&options=-c%20search_path%3Dt_<name>` to `DATABASE_URL` (`pool_config` keeps the URL's options) and starts with
`DROP SCHEMA IF EXISTS t_<name> CASCADE; CREATE SCHEMA t_<name>` (`schema_tests.blood` shows how).

## Time limits

A statement ends after 5 seconds and a lock wait after 2 seconds (`settings.blood`). Both are enforced by PostgreSQL, so
they do not help when PostgreSQL itself stops answering. The request limit in `apps/aleph-api/app.blood` covers that.
The one longer limit is the worker's `ANALYZE` after a job's last row, 30 seconds (`revision.blood`).

## Planner statistics

The index job analyzes `elements`, `element_measures`, `dependencies`, `dependency_rollups`, `unresolved_references`,
the tables of the history, those of the changes, those of the file groups and those of the ways itself, before it publishes. While a table lists every revision it holds in its statistics, which it does up to some 100 of them, a
revision it has not seen is estimated at one row, and a join of its elements and dependencies becomes a cross product:
on Toadie and Flow `listDependencySites` then ended after 4 s with 503 and the graph took 1.4 to 2.8 s, against 10 to
40 ms once analyzed. Autovacuum does the same work only up to a minute later. The job runs into it as well: counting the changes of the
elements took over 5 s for 5,000 of them, so the four tables it reads are analyzed before. A failed `ANALYZE` is logged and the
revision is published. The graph, the places, the lists of dependencies and the unresolved names do not
rest on these statistics ("What the queries need" in `indexing.md`). The reads of the elements themselves still do: at
400,000 elements one element took 313 ms and a search by name 143 ms in a revision the statistics did not know, against
1 ms analyzed.

- `ANALYZE` of the four there were before `element_measures` took 180 to 354 ms a job on
  Toadie, Flow and Lettuce, with up to nine revisions held. It reads a sample of 30,000 rows a table, so it does not grow
  with a table past that.
- Sweeping needs no `ANALYZE`: it removes revisions nobody asks for, and the rest stay in the statistics.
- `revision_id` keeps the default statistics target, 100. Measured with 400 revisions and 6.4 million rows: the list
  holds 100 values, so a revision not in it gets the average and not one row, a large new one is listed after its
  `ANALYZE` (90,840 rows estimated, 87,938 there) and a small one is estimated too high, which does no harm. A target
  of 1,000 estimates every revision well, takes 590 ms instead of 80 ms, and gives one not yet analyzed one row again.
