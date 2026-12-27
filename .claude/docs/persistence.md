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

## Database tests

A test tagged `db` works in a schema of its own, `t_<name>`, because all of them share one database. It adds
`&options=-c%20search_path%3Dt_<name>` to `DATABASE_URL` (`pool_config` keeps the URL's options) and starts with
`DROP SCHEMA IF EXISTS t_<name> CASCADE; CREATE SCHEMA t_<name>` (`schema_tests.blood` shows how).

## Time limits

A statement ends after 5 seconds and a lock wait after 2 seconds (`settings.blood`). Both are enforced by PostgreSQL, so
they do not help when PostgreSQL itself stops answering. The request limit in `apps/aleph-api/app.blood` covers that.
