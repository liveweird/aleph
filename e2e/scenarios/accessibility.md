# Accessibility

- **Spec**: [tests/accessibility.spec.ts](../tests/accessibility.spec.ts)
- **Actors**: the seed administrator (read and create only), throwaway accounts

Each scenario runs once per colour scheme, light and dark, with axe on the WCAG 2.0 and 2.1 A and AA rules.

## Scenario: the sign-in page passes axe in the <scheme> scheme

1. A visitor sees the empty form, then the form with its field errors, then a refused sign-in.
   - *Expected*: no violation in any of the three.

## Scenario: the signed-in pages pass axe in the <scheme> scheme

1. An administrator opens each page, the repository list among them, and the user list with its filters.
   - *Expected*: no violation.

## Scenario: the dialogs and menus pass axe in the <scheme> scheme

1. An administrator opens the one-time password dialog, a row's menu, the delete and reset confirmations, the dialog
   that adds a repository, the account menu and the command palette.
   - *Expected*: no violation.
