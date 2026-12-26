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

A bad value stops the process at startup. Every problem is reported at once, without the value.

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
