# Managing accounts

- **Spec**: [tests/users.spec.ts](../tests/users.spec.ts)
- **Actors**: the seed administrator (reads and creates only), throwaway accounts

## Scenario: an administrator creates an account and sees its password once

1. The administrator goes to Users, picks "New user", gives a name and an email in capitals, and creates.
   - *Expected*: a dialog with the email in lower case and a masked password, which "Show password" reveals.
2. They press Escape.
   - *Expected*: the dialog stays.
3. They close it and reload the list.
   - *Expected*: the password is nowhere on the page.
4. The new person signs in with that email and password.
   - *Expected*: the home page.

## Scenario: an administrator renames an account and makes it an administrator

1. The person is signed in. The administrator edits their account: a new name, and "Administrator" ticked.
   - *Expected*: "User updated", and the list shows the new name as an administrator.
2. The person reloads.
   - *Expected*: the sign-in page, because a role change ends their sessions.
3. They sign in again.
   - *Expected*: the sidebar has the Administration section.

## Scenario: a name with a character that cannot be seen is refused on the form

1. The administrator creates an account whose name holds a zero width space.
   - *Expected*: "Name must not hold characters that cannot be seen or that reorder text", and nothing is sent.
2. They give a name made of a zero width joiner only.
   - *Expected*: "Name needs at least one visible character".

## Scenario: an email that another account uses is refused on create and on edit

1. The administrator creates an account with another account's email, in capitals.
   - *Expected*: "This email is already used by another account.", and no password dialog.
2. They edit a second account and give it that email.
   - *Expected*: the same message, and the account keeps its email.

## Scenario: an administrator resets a password, which signs the person out

1. The person is signed in. The administrator picks "Reset password" in their row and confirms.
   - *Expected*: a dialog with the new password, masked until shown.
2. The person reloads.
   - *Expected*: the sign-in page.
3. They sign in with the old password, then with the new one.
   - *Expected*: the old one is refused, the new one works.

## Scenario: an administrator deletes an account, which can then no longer sign in

1. The person is signed in. The administrator picks "Delete" in their row and confirms.
   - *Expected*: "User deleted", and the account is gone from the list.
2. The person reloads, then tries to sign in.
   - *Expected*: the sign-in page, and their password is refused.

## Scenario: an administrator cannot delete or reset their own account from the list

1. An administrator opens the menu of their own row.
   - *Expected*: "Edit" only, and "You cannot delete your own account."

## Scenario: a regular user sees no Administration and cannot open the user pages

1. A regular user signs in.
   - *Expected*: no Administration section and no Users link.
2. They type the address of the list, of "New user" and of their own edit page.
   - *Expected*: each sends them home, and the server is asked nothing it would refuse.

## Not covered here

- **The last administrator cannot be demoted.** Showing the message needs the seed administrator to be the only one and
  then to be edited, which would break every other journey's session. The server's database tests cover the rule, and
  the web tests the message.
