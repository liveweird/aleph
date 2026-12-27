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

A bad value stops the process at startup. Every problem is reported at once, without the value.

A variable passed through Compose, `ADMIN_INITIAL_PASSWORD` included, stays readable in the container's configuration
(`docker inspect aleph-api`) until the container is recreated. So unset it after the first start and run `make up`
again, or change the password once signed in.

## Health checks

`/healthz` never uses the database. `/readyz` needs the database to answer and its schema to be up to date. Neither is in
the OpenAPI contract. `aleph-worker health` succeeds when the worker's last heartbeat is less than a minute old.

## Logs

One line per event on standard error, as `key=value` pairs. A database error is logged by name only, because its text can
repeat data. Every response carries `X-Request-Id`; a safe id sent by the caller is kept.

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
