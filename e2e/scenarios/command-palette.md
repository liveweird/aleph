# Command palette

- **Spec**: [tests/command-palette.spec.ts](../tests/command-palette.spec.ts)
- **Actors**: the seed administrator (read only), a throwaway account

## Scenario: the command palette jumps to pages by shortcut and by the header button

1. The administrator presses Ctrl K, types "Users" and presses Enter.
   - *Expected*: the user list, and the palette closes.
2. They open it with the header button and type something no page is called.
   - *Expected*: "Nothing found".
3. They type "Changelog" and pick it.
   - *Expected*: the changelog.

## Scenario: a regular user's palette offers no administration page

1. A regular user presses Ctrl K.
   - *Expected*: Home, Change password and Changelog, and no Users.
