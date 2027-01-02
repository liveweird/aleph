# Accessibility

- **Spec**: [tests/accessibility.spec.ts](../tests/accessibility.spec.ts)
- **Actors**: the seed administrator (read and create only), throwaway accounts

Each scenario runs once per colour scheme, light and dark, with axe on the WCAG 2.0 and 2.1 A and AA rules.

## Scenario: a name that is a link is marked as one in the <scheme> scheme

1. An administrator opens the element list of the `shared` repository of [fixtures/repos.sh](../fixtures/repos.sh), and
   points at the first name.
   - *Expected*: the name has a line under it at rest, and another colour of line while pointed at.
2. They click it.
   - *Expected*: the panel of the element, whose title has no line under it.

## Scenario: the sign-in page passes axe in the <scheme> scheme

1. A visitor sees the empty form, then the form with its field errors, then a refused sign-in.
   - *Expected*: no violation in any of the three.

## Scenario: the signed-in pages pass axe in the <scheme> scheme

1. An administrator opens each page, the repository list among them, and the user list with its filters.
   - *Expected*: no violation.

## Scenario: the page of the tables passes axe in the <scheme> scheme

1. An administrator opens the tables of the `tables` repository, chooses `users`, opens the declarations of a file and
   the same as a table, keeps the tables of one package, looks at how they relate, and opens the tables of `hub`, which
   has none.
   - *Expected*: no violation in any of the five.

## Scenario: the page of the endpoints passes axe in the <scheme> scheme

1. An administrator opens the endpoints of the `endpoints` repository, chooses `GET /orders/latest`, whose way is only
   possible, and opens the same as a table; then chooses `users` "By table", and opens the endpoints of `hub`, which has
   none.
   - *Expected*: no violation in any of the three.

## Scenario: the dialogs and menus pass axe in the <scheme> scheme

1. An administrator opens the one-time password dialog, a row's menu, the delete and reset confirmations, the dialog
   that adds a repository, the account menu and the command palette.
   - *Expected*: no violation.
