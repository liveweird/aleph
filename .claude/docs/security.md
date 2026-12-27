# Security

Blood's cryptography, argon2 and SHA-256 included, is unaudited, so Aleph is for the local machine only.

Compose publishes its ports on 127.0.0.1 only. That is not the same as the API listening there: inside Docker it listens
on 0.0.0.0, so other containers on Docker's default bridge can reach port 8098 directly, whatever the host publishes.
Outside Docker the API listens on 127.0.0.1 unless `ALEPH_HTTP_ADDR` says otherwise.

## Password storage

`server/apps/aleph-api/auth/password.blood` is the only code that hashes a password.

- A stored password is a PHC string, `$argon2id$v=19$m=65536,t=3,p=4$<salt>$<hash>`: 16 random bytes of salt and a
  32 byte hash, in unpadded base64.
- Verification takes the costs from the string, so a new cost leaves old hashes working. It refuses a malformed string
  and costs above m=65536, t=10, p=4, and compares the hash in constant time. Raise that ceiling in the same change as
  a cost that exceeds it.
- A new password has at least 10 characters and at most 1024 bytes of UTF-8, and is not `changeme-aleph`, which is
  public.

## Email addresses

`canonical_email` (`users/repository.blood`) is the one rule. Surrounding whitespace goes, Unicode whitespace included.
What is left must be printable ASCII without spaces, at most 254 characters, with exactly one `@` and something on both
sides. It is stored in lower case. ASCII only, because look-alike letters and composed or decomposed letters would give
one mailbox two accounts.

## Sessions

`apps/aleph-api/auth/sessions.blood`. Sign-in answers with a random 256-bit token, which the client sends as
`Authorization: Bearer`. The database holds only its SHA-256, so a copy of the `sessions` table signs nobody in. The
session id in the answer and in the audit trail is a name, not a credential.

A session ends:

- `SESSION_IDLE_SECONDS` (3600) after its last use. The last-seen time is written at most once a minute, so a session
  can end up to a minute earlier than that.
- `SESSION_MAX_SECONDS` (12 hours) after sign-in, however much it is used.
- at sign-out,
- when its account is deleted or the account's `auth_version` changes. A new password, email or role raises
  `auth_version`, and so does deleting, so that restoring a deleted account in the database does not revive its
  sessions.

Expired rows are deleted at the next sign-in. There is no cookie, so there is nothing for another site to send along.

## Sign-in

- An unknown address, a wrong password and a deleted account get the same 401. Each costs one argon2 verification at
  production cost: with no account, against a stand-in string that nothing matches.
- Two requests get that 401 at once, without hashing and without being counted: a text that is not an address (see
  above) and a password over 1024 bytes. No account can have either, and both rules are public, so the quick answer
  tells nothing. An email of more than 254 characters as sent is a 400, the contract's `maxLength`.
- After `LOGIN_LOCKOUT_THRESHOLD` (5) failures in a row, an address is refused with 429 for
  `LOGIN_LOCKOUT_DURATION_SECONDS` (900), whether or not it has an account. A locked address costs no hashing. A
  success forgets the failures.
- Anyone who can reach the API can lock an account out by guessing wrong at its address.

### The throttle fails closed

The counts are in memory, at most 10 000 addresses, in a map that resists chosen keys. A count is never dropped to make
room for another address: if it were, a flood of made-up addresses could keep a real one from ever reaching the
threshold. Counts untouched for a lockout window and ended lockouts are dropped. When the map is still full, every
address that is not in it is refused with 429, and `login.throttle_full` is recorded once per lockout window. A restart
forgets everything.

Every counted failure costs a verification, so at 130 ms each fewer than 7000 fit in 15 minutes, and with the default
limits the map does not fill. On much faster hardware or with a long `LOGIN_LOCKOUT_DURATION_SECONDS` it can, and then
nobody whose address is not tracked can sign in until entries run out.

### A flood of sign-ins

The API handles one request at a time, and a verification takes about 130 ms. So about seven sign-in attempts a second
fill it, and while somebody sends more than that, everyone else waits, signed-in users included. The throttle does not
prevent this: it counts per address, and a new address each time is never locked. What limits the damage is that only
a client on this machine or on Docker's default bridge can reach the API. There is no limit per caller. Do not expose
the API to a network you do not trust.

## Accounts

- Only an administrator lists, creates, changes and deletes accounts. Everybody reads their own account and sets their
  own language and password.
- Nobody deletes their own account. The last active administrator cannot be demoted. An administrator may demote
  themself while another one remains.
- A demotion or deletion locks the rows of the active administrators first and checks there that the caller is still
  one of them, so two administrators cannot remove each other at the same moment.
- Changing your own password needs the current one, also for an administrator. An administrator sets another user's
  password without it. Either way every session of the account ends, and the `password_seeded` mark goes. The current
  password can be guessed by whoever holds a session: nothing throttles it, every miss is audited.

## Guards

Every route declares its `Access` in `routes.blood`, and `auth/guard.blood` enforces it before anything reads the body:
the route (404, 405), then the session (401), then the role (403), and only then decoding and validation (400) and the
action. A regular user with a bad id therefore gets 403, and an administrator 400. `auth/guard_tests.blood` checks the
order on every route in the table. `routes_tests.blood` pins the access of each operation, because `make check-routes`
cannot tell a signed-in route from an administrator's.

An unexpected database error is a 500 problem without detail. The log line has the request id, the operation and the
error's name.

The HTTP server refuses some requests itself, before the route and the guard, and answers them as `text/plain` rather
than a problem: a body over 1 MiB (413), a request head over 8 KiB or 32 header lines (431, or 414 when the target is
what does not fit) and a malformed request (400). Blood 0.0.23 has no way to change those answers.

## The first administrator

The API does this after the migrations and before it listens (`apps/aleph-api/bootstrap.blood`):

1. In production, an active account marked `password_seeded` stops the start. Changing its password in development
   removes the mark.
2. With no active administrator, it creates `admin@aleph.local` from `ADMIN_INITIAL_PASSWORD`. Without the variable,
   development uses `changeme-aleph` and marks the account `password_seeded`; production does not start.
3. The variable's value must pass the password rule, so `changeme-aleph` is refused even in development. It must not
   begin or end with whitespace or contain a control character: a secret made with `echo` ends in a newline that nobody
   can type at sign-in. Make one with `printf %s` instead.
4. If an account that is not an administrator already has `admin@aleph.local`, the API does not start. It never promotes
   that account.

While there is an active administrator the variable is ignored: it never changes a password, and it can be removed after
the first start.

### When nobody can sign in

Another administrator can set a password in the application. When none can sign in, mark every active administrator
deleted in the database, set `ADMIN_INITIAL_PASSWORD` and restart the API:

```sql
UPDATE users SET marked_as_deleted = TRUE, auth_version = auth_version + 1
WHERE role = 'ADMIN' AND NOT marked_as_deleted;
```

All of them, because the API creates an administrator only when there is no active one. It creates a new account at
`admin@aleph.local`, and the old sessions stay dead. A lockout needs none of this: it ends by itself, or with a restart.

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
| `login.success` | `user_id`, `email`, `session_id` | A sign-in worked |
| `login.failure` | `email`, `reason` (`unknown_email`, `wrong_password`, `bad_email`, `long_password`) | A sign-in was refused. `bad_email` has no `email` |
| `login.lockout` | `email` | That failure locked the address |
| `login.rejected_locked` | `email` | A sign-in for a locked address |
| `login.throttle_full` | none | The throttle is full and refuses new addresses. Once per lockout window |
| `logout` | `user_id`, `session_id` | A sign-out |
| `session.rejected` | `reason` (`unknown_token`, `expired`, `idle`, `account_deleted`, `account_changed`), and `user_id`, `session_id` when the session exists | A token that signs nobody in |
| `access.denied` | `user_id`, `operation` | A signed-in caller without the right to it |
| `user.created` | `by_user_id`, `user_id`, `email`, `roles`, `language` | An administrator created an account |
| `user.updated` | `by_user_id`, `user_id`, and `name_from`, `name_to`, `email_from`, `email_to` for what changed | A name or email changed |
| `user.roles_changed` | `by_user_id`, `user_id`, `roles_from`, `roles_to` | A role changed |
| `user.deleted` | `by_user_id`, `user_id` | An account was deleted |
| `user.language_changed` | `by_user_id`, `user_id`, `from`, `to` | A language changed |
| `password.changed` | `by_user_id`, `user_id`, `self` | A password was set |
| `password.change_denied` | `by_user_id`, `user_id`, `reason` | The current password was missing or wrong |
