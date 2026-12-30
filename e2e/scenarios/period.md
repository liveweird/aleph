# The period of history

- **Spec**: [tests/period.spec.ts](../tests/period.spec.ts)
- **Actors**: the seed administrator, who only reads
- **Given**: the `habits` repository of [fixtures/repos.sh](../fixtures/repos.sh), indexed. All six of its commits are of
  January 1, 2024

## Scenario: the last 30 days are counted back from the indexed commit, and kept from page to page

1. An administrator chooses "Last 30 days" on "Change together".
   - *Expected*: the address holds the period, a line names December 3, 2023 to January 1, 2024, both pairs stay with the
     six commits of the period, and the column "Lift" is gone.
2. They go on to "Elements", choose "Hotspots" and reload.
   - *Expected*: the period is still chosen, the functions are listed, and there is no column of recent changes.

## Scenario: two dates with no commit between them, and back to the whole history

1. An administrator chooses "Between two dates…" and applies January 2 to January 31, 2024.
   - *Expected*: the line names those days, and the list says that no commit was written in this period.
2. They press "Show the whole history" from the keyboard.
   - *Expected*: the pairs are back, the address has no period, and the control of the period has the focus.

## Scenario: a period and libraries share the address

1. An administrator opens "Elements" of the last 30 days and switches libraries on, under "Filters".
   - *Expected*: the address holds both.
2. They choose "Last 90 days" and reload.
   - *Expected*: the address still holds both, and both are still chosen.
3. They go to "Change together", back to "Elements", press "Elements" once more and use the browser's Back.
   - *Expected*: Back leads to "Change together": pressing the link of the page one is on added no step.
4. They open the page of a class from the list and press "Copy link".
   - *Expected*: the address of the page holds both; the copied one says that libraries are shown and has no period.

## Scenario: a period passes axe in the <scheme> scheme

1. An administrator opens the pairs of the last 30 days, then the two dates, in each colour scheme.
   - *Expected*: no violation of the WCAG 2.0 and 2.1 A and AA rules.
