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
- Each migration has a file of its own. `users_table_tests.blood` pins the SHA-256 of all of them, so a new one adds a
  line there.

## Accounts

`users.email` is stored trimmed and in lower case (`canonical_email`), and is unique among active accounts. Accounts are
never removed: `marked_as_deleted` hides them, so every query says which rows it means.

## Database tests

A test tagged `db` works in a schema of its own, `t_<name>`, because all of them share one database. It adds
`&options=-c%20search_path%3Dt_<name>` to `DATABASE_URL` (`pool_config` keeps the URL's options) and starts with
`DROP SCHEMA IF EXISTS t_<name> CASCADE; CREATE SCHEMA t_<name>`.

## Tests

A test tagged `db` works in a PostgreSQL schema of its own, because all of them share one server. It adds
`&options=-c%20search_path%3Dt_<name>` to `DATABASE_URL` and creates that schema as its first statement
(`schema_tests.blood` shows how).

## Time limits

A statement ends after 5 seconds and a lock wait after 2 seconds (`settings.blood`). Both are enforced by PostgreSQL, so
they do not help when PostgreSQL itself stops answering. The request limit in `apps/aleph-api/app.blood` covers that.
