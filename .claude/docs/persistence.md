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

## Tests

A test tagged `db` works in a PostgreSQL schema of its own, because all of them share one server. It adds
`&options=-c%20search_path%3Dt_<name>` to `DATABASE_URL` and creates that schema as its first statement
(`schema_tests.blood` shows how).

## Time limits

A statement ends after 5 seconds and a lock wait after 2 seconds (`settings.blood`). Both are enforced by PostgreSQL, so
they do not help when PostgreSQL itself stops answering. The request limit in `apps/aleph-api/app.blood` covers that.
