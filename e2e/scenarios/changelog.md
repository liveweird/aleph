# Changelog and what's new

- **Spec**: [tests/changelog.spec.ts](../tests/changelog.spec.ts)
- **Actors**: throwaway accounts

## Scenario: the what's-new dot leads to the changelog and clears once it is read

1. A person signs in on a new device.
   - *Expected*: a "What's new" dot on the account menu, and "New" beside Changelog in it.
2. They open the changelog.
   - *Expected*: the releases with their versions, and the dot is gone, also after a reload.

## Scenario: the version stamp links to the changelog, which reads in the account's language

1. A person whose language is Polish clicks the version stamp under the sidebar.
   - *Expected*: the changelog, with the entries in Polish.
