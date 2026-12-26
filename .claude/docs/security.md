# Security

Aleph binds to 127.0.0.1 only: Blood's cryptography, argon2 included, is unaudited.

## Password storage

`server/apps/aleph-api/auth/password.blood` is the only code that hashes a password.

- A stored password is a PHC string, `$argon2id$v=19$m=65536,t=3,p=4$<salt>$<hash>`: 16 random bytes of salt and a
  32 byte hash, in unpadded base64.
- Verification takes the costs from the string, so a new cost leaves old hashes working. It refuses a malformed string
  and costs above m=65536, t=10, p=4, and compares the hash in constant time. Raise that ceiling in the same change as
  a cost that exceeds it.
- A new password has at least 10 characters and at most 1024 bytes of UTF-8.

### Cost

New hashes use RFC 9106's second recommended set: 64 MiB, t=3, p=4. The API runs one request at a time and ends a
request after 4 seconds, so the rule is: this set while one hash takes 400 ms or less, otherwise 19 MiB, t=2, p=1.

Measured on 2026-12-27 in the toolchain container (linux/arm64 on an Apple silicon Mac, `--release`, Blood 0.0.23):

| Cost | One hash |
|---|---|
| 64 MiB, t=3, p=4 | 111 to 145 ms |
| 19 MiB, t=2, p=1 | 20 to 26 ms |

amd64 has not been measured. Measure again after a Blood upgrade.

## The first administrator

The API does this after the migrations and before it listens (`apps/aleph-api/bootstrap.blood`):

1. In production, an active account marked `password_seeded` stops the start.
2. With no active administrator, it creates `admin@aleph.local` from `ADMIN_INITIAL_PASSWORD`. Without the variable,
   development uses `changeme-aleph` and marks the account `password_seeded`; production does not start.
3. `changeme-aleph` is public. Production refuses it as the variable's value, and development marks the account however
   the value arrived.

While there is an active administrator the variable is ignored: it never changes a password, and it can be removed after
the first start. Nothing clears `password_seeded` yet, so moving a development database to production means recreating
it.

## Audit trail

`Audit.record(event, fields)`. The `AuditLog` layer writes one line per event to standard error:

```
level=info audit=bootstrap.admin_created user_id="1" email="admin@aleph.local" seeded="true"
```

Every value is quoted. Quotes, backslashes, control characters, bidirectional controls and line separators are written
as `\uXXXX`, because some values come from callers who are not signed in. Never record a password, a hash, a token or a
database URL.

| Event | Fields | When |
|---|---|---|
| `bootstrap.admin_created` | `user_id`, `email`, `seeded` | The API created an administrator at startup |
