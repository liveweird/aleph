# Files that change together

- **Spec**: [tests/co-changes.spec.ts](../tests/co-changes.spec.ts)
- **Actors**: the seed administrator, who only reads
- **Given**: the `habits` repository of [fixtures/repos.sh](../fixtures/repos.sh), indexed. Five commits changed all of
  its six files, and one more only `Till.kt`, which uses `Discount.kt`

## Scenario: two files without a dependency that change together, down to the commits

1. An administrator follows "Change together" from the repository's page.
   - *Expected*: the view "Hidden links" with two pairs, `Discount.kt` and `Refund.kt` first, each with 5 of 5 changes,
     and nothing found between them.
2. They open the commits of that pair.
   - *Expected*: the five commits, by the first lines of their messages.
3. They choose "With unread files", then "All pairs".
   - *Expected*: the three pairs with `till.yaml`, for which a dependency cannot be told, then all fifteen.

## Scenario: a file says what it changes together with

1. An administrator opens `Discount.kt` from the list, and its tab "Measures".
   - *Expected*: `Refund.kt`, a link to its page, with the number of commits, and no document.
2. They press "Show them".
   - *Expected*: `README.md` is listed too.

## Scenario: the pairs pass axe in the <scheme> scheme

1. An administrator opens the commits of a pair, then what a file changes together with, in each colour scheme.
   - *Expected*: no violation of the WCAG 2.0 and 2.1 A and AA rules.
