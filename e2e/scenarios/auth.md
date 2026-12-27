# Signing in, signing out, and your own password

- **Spec**: [tests/auth.spec.ts](../tests/auth.spec.ts)
- **Actors**: throwaway accounts

## Scenario: a wrong password is refused and the right one signs in

1. A person fills the sign-in form with their email and a wrong password.
   - *Expected*: "Invalid email or password", and they stay on the sign-in page.
2. They send the right password.
   - *Expected*: the home page, with the account menu in the header.

## Scenario: a protected page sends a visitor to sign-in and back again

1. A visitor opens "Change password" with a query string and a fragment in the address.
   - *Expected*: the sign-in page.
2. They sign in.
   - *Expected*: the page they asked for, at the same address.

## Scenario: signing out ends the session in the browser and on the server

1. A signed-in person opens the account menu and picks "Sign out".
   - *Expected*: the sign-in page, saying "You've been signed out."
2. They open the home page.
   - *Expected*: the sign-in page again.
3. A request is made with the token of the ended session.
   - *Expected*: 401.

## Scenario: changing your own password signs out every device and retires the old one

1. A person signed in on two devices opens "Change password" and types two different new passwords.
   - *Expected*: "Passwords do not match".
2. They correct it, with a wrong current password.
   - *Expected*: "The current password is incorrect."
3. They give the right current password.
   - *Expected*: the sign-in page, saying the password changed.
4. They reload the other device.
   - *Expected*: the sign-in page.
5. They sign in with the old password, then with the new one.
   - *Expected*: the old one is refused, the new one works.

## Not covered here

- **The lockout after repeated failures** (429) and **session expiry**: the contract suite and the server's tests.
