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
| Email already used by another account (create, edit) | 409 | error on the Email field |
| Demoting the last active administrator | 409 | message above the form buttons |
| Deleting the last active administrator | 409 | message in the delete dialog |
| Deleting yourself | 403 | not offered; your own row says why, and the dialog repeats it on a 403 |
| Wrong current password | 403 | error on the Current password field |

The contract gives both 409s of an edit the same shape. `pages/EditUser.tsx` tells them apart by what the edit changed;
only an edit that both demotes and changes the address reads the `detail`, looking for "administrator".

## Passwords

- At least 10 characters and at most 1024 UTF-8 bytes.
- A new account's password is generated in the browser, shown once, and never stored by the app. The server keeps only a
  hash, so a lost one cannot be shown again.
- Changing your own password needs the current one, ends the session and returns to sign-in.
- The web app has no screen for an administrator to set another user's password, though the contract allows it.

## Language

The account's language applies at sign-in. The header menu changes your own at once; the edit form changes anyone's.
