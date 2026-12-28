# Operations

## Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `DATABASE_URL` | none, required | PostgreSQL URL. It holds a password: never log it. |
| `ALEPH_HTTP_ADDR` | `127.0.0.1` | `127.0.0.1` or `0.0.0.0`. Compose uses the second inside the container. |
| `ALEPH_HTTP_PORT` | `8098` | Port of the API and the web app. |
| `WEB_STATIC_DIR` | none | Folder with the built web app. Without it only the API answers. |
| `ALEPH_ENV` | `production` | `production` or `development`. Compose uses the second. |
| `ADMIN_INITIAL_PASSWORD` | none | Password of the first administrator (`security.md`). Production needs it while there is no administrator. It is a secret: never log it. Empty counts as unset. |
| `SESSION_IDLE_SECONDS` | `3600` | A session ends this long after its last use. 120 to 2592000. |
| `SESSION_MAX_SECONDS` | `43200` | A session ends this long after sign-in. 120 to 2592000. |
| `LOGIN_LOCKOUT_THRESHOLD` | `5` | Failed sign-ins in a row that lock an address. 1 to 1000. |
| `LOGIN_LOCKOUT_DURATION_SECONDS` | `900` | How long the address stays locked. 1 to 86400. |
| `ALEPH_ALLOWED_HOSTS` | none | More host names the API answers to, besides `127.0.0.1`, `localhost` and `[::1]`: names without ports, separated by commas. Any other `Host` gets 421, and under `/api/` an `Origin` with any other host gets 403 (`security.md`). Set it behind a reverse proxy. |
| `ALEPH_REPOS_DIR` | `./docker/no-repos` | Read by Compose, not by a process: the folder of repositories on the host. |
| `ALEPH_WORKER_MEMORY` | `3g` | Read by Compose: the most memory the worker may use, swap included ("Index jobs"). |

A bad value stops the process at startup. Every problem is reported at once, without the value.

A variable passed through Compose, `ADMIN_INITIAL_PASSWORD` included, stays readable in the container's configuration
(`docker inspect aleph-api`) until the container is recreated. So unset it after the first start and run `make up`
again, or change the password once signed in.

## The repositories folder

`ALEPH_REPOS_DIR=/path/to/repositories make up` gives the worker that folder, read-only, at `/repos`. The API never gets
it. A folder that does not exist stops `make up`. Without the variable the worker gets `docker/no-repos`, which holds no
repository.

At its start and then every 60 seconds, the worker lists the folder and records in `repository_candidates` each Git
repository it finds, with why it cannot be indexed, if so (`security.md`). It looks three folders deep, does not look
inside a repository, and goes through no link. A repository has a `.git` folder with a `HEAD`, or is bare; the folder
may be one itself. A link that leads to a folder, or out of the mounted folder, is listed as refused; a chain of more
than 16 links is left out. One scan visits at most 2000 folders, the shallow ones first, and looks into at most 500
symbolic links. An entry, folder or file, whose name is not UTF-8, and a folder or link whose path is over 1024 bytes,
are left out.

An administrator adds a repository from that list, on the Repositories page or with `POST /api/v1/repositories`, so a new
folder can be added up to a minute after it appears.

The worker runs as user 10001. On a Linux host, what that user may not read is refused as `UNREADABLE`. If your
repositories are private to your account, run the worker as yourself with a `docker-compose.override.yaml`:

```yaml
services:
  worker:
    user: "1000:1000" # your `id -u` and `id -g`
```

The parser step writes the files of a batch to `/scratch`, a tmpfs of 32 MiB in which nothing may run. It is open to
any user, so the override above needs no line for it; the folder of a batch is the worker's alone and goes with the
batch.

## Index jobs

Registering a repository queues its first job, and the worker takes it within 2 seconds, or after the job it is on.
`indexing.md` says what a job records, what ends one and its limits. None of the limits is configurable.

The worker's container is limited to 3 GB (`ALEPH_WORKER_MEMORY`), with no swap on top. That is reckoned as about
1.3 GB for 500,000 elements, as measured, 512 MiB for the parser, and the rest for Git and the list of files. A
repository that needs more ends the worker, which starts again; the job is taken up 60 seconds later and fails after
four attempts. Raise the limit for a very large repository.

Stopping the worker is safe at any time: a job it was on goes back to the queue. A job of a worker that was killed is
claimed again after 60 seconds at most. Each uses one of its four attempts, so a job restarted four times fails.

## Running a query

```
echo "MATCH (a:type)-[:calls]->(b:type) RETURN a" | docker exec -i aleph-api aleph-api query --revision 1
```

`aleph-api query --revision <id> [--explain] [--names] [--rows <n>]` reads a query (`query-language.md`) from standard
input, answers it over one revision with the API's connection settings and prints JSON lines: the number of elements, the rows each
stage read and handed on, and the milliseconds, or the refusal. `--explain` prints PostgreSQL's plan instead, having run
the statement. No element is named unless `--names` asks for it. `--rows` sets how many rows a stage may read, up to
2,000,000, to measure what the cap should be. A database error is reported by name, as in the logs
(`level=error command=query error=db_connection`), and the command fails. It needs `DATABASE_URL`, writes nothing and
asks no one who may read what: whoever can run it can read the database anyway.

## Health checks

`/healthz` never uses the database. `/readyz` needs the database to answer and its schema to be up to date. Neither is in
the OpenAPI contract. `aleph-worker health` succeeds when the worker's last heartbeat is less than a minute old, and
`aleph-api health` when the API on `ALEPH_HTTP_PORT` of the same container answers `/readyz` with 200.

## The image

It is distroless: no shell, no `curl`, no package manager. `docker exec` can run only `aleph-api`, `aleph-worker` and
a `parse-*` program. To see its processes and its network, join the container from an image that has tools:

```sh
docker run --rm -it --network container:aleph-net --pid container:aleph-api postgres:18-alpine sh
```

`docker cp aleph-api:/app/web .` copies files out of it.

Security fixes arrive with a newer base image, which Dependabot proposes; `make image-check` fails while a fix for a
HIGH or CRITICAL vulnerability is missing.

## Logs

One line per event on standard error, as `key=value` pairs. A database error is logged by name only, because its text can
repeat data. Every response carries `X-Request-Id`; a safe id sent by the caller is kept.

The worker logs a scan when its summary differs from the one before: `level=info scan=done`, then the folders visited,
the candidates and refused ones among them, the entries left out for their names, and whether a limit cut it off. No folder name is logged.

Of a job it logs `job=<id>` and then `attempt=<n> claimed`, `problem=<code>`, `closed=<status>` or `ended=` with
`published`, `released`, `cancelled`, `lost_lease`, `failed` or `abandoned`. `queue=unavailable` is logged once when the
queue cannot be read, `lease=not_renewed` and `heartbeat=failed` for each write that failed. A job that has opened the
repository logs `source_address=found`, `none` or `unreadable`: whether its `config` says where it is hosted, never the
address. A job that gets through
its two passes logs the counts of files, elements, references, notes and faults with the time of each pass, then
`store_ms`, and for the history `history=<state> added= gone= history_ms=` and `history_rules=<done or not_done> rules_ms=`, then
`changes=<done or not_done> changes_ms=` for the changes of each element. `cause=timeout`, `cause=constraint` or
`cause=too_many` before it says what kept them away. A parser or a plugin that fails is logged in its own words. A job that ends as `ANALYSIS_FAILED` logs
`stray_rows=<n>` and up to 10 of those rows as element ids and counts, or `changed_kind=<name>` for each kind stored
with another category than its plugin declares. No path is logged.

Security events are lines of the form `level=info audit=<area>.<event> key="value"`; the format and the list of events
are in `security.md`.

## The Compose stack

The `net` service only holds the network namespace and publishes the ports; the others join it. It has to be separate:
when the owner of a namespace restarts, the services that joined it stay cut off. PostgreSQL owned it at first, and
restarting it made the API unreachable.

PostgreSQL publishes no port and listens only inside the namespace. To query it:

```sh
docker exec -it aleph-postgres psql -U aleph -d aleph
```
