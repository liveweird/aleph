# Sign-in and accounts in the web app

What the user can do, and which refusal appears where. The contract is `openapi/documentation.yaml`; the server enforces
every rule below, the web app only explains it.

## Roles

Everyone is a regular user. `ADMIN` adds user administration: the Users page, its navigation entry and its routes. A
regular user changes only their own language and password.

## Sign-in and sessions

- The token is opaque, with no refresh. A 401 on any request ends the session and returns to sign-in.
- Too many failed attempts for one email answer 429; the form says to try again shortly.
- A new password, email or role ends every session of that account, so the user signs in again.

## Refusals and where they show

| Situation | Status | Where |
|---|---|---|
| Email already used by another account (create, edit) | 409 `email-taken` | error on the Email field |
| Demoting the last active administrator | 409 `last-administrator` | message above the form buttons |
| Resetting the password of a deleted account | 404 | message in the reset dialog |
| Deleting yourself | 403 | not offered; your own row says why, and the dialog repeats it on a 403 |
| Wrong current password | 403 | error on the Current password field |

A 409 says which conflict it is in the problem's `type`: `urn:aleph:problem:email-taken` or
`urn:aleph:problem:last-administrator`. The web app decides by `status` and `type`, never by `detail`.

Nobody can delete their own account, so a delete always leaves an administrator and has no conflict to show. An
administrator may demote themself while another active one remains, which signs them out.

## Email addresses

Surrounding whitespace is ignored and case does not matter. An address is printable ASCII without spaces, with one `@`
that has something on both sides. `utils/userForm.ts` applies the same rule before the request is sent.

## Passwords

- At least 10 characters and at most 1024 UTF-8 bytes.
- A new account's password is generated in the browser, shown once, and never stored by the app. The server keeps only a
  hash, so a lost one cannot be shown again.
- Changing your own password needs the current one, ends the session and returns to sign-in.
- An administrator resets another account's password from its row on the Users page: after a confirmation a new one is
  generated and shown once, and that account is signed out everywhere. There is no such action on one's own row.
- A password is never put into a link or a message draft: hand it over from the one-time dialog.

## Language

The account's language applies at sign-in. The header menu changes your own at once; the edit form changes anyone's.
