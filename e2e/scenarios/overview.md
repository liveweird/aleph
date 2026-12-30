# What an indexed repository says

- **Spec**: [tests/overview.spec.ts](../tests/overview.spec.ts)
- **Actors**: the seed administrator (reads, and indexes again or cancels)
- **Given**: two repositories of [fixtures/repos.sh](../fixtures/repos.sh) that only this spec uses: `journey`, a copy of
  the code base counted by hand in [fixtures/shared.expected.mjs](../fixtures/shared.expected.mjs), and `large`, two
  thousand files; `journey` has an `origin` on GitHub

## Scenario: the overview counts what was read and what was not

1. An administrator opens an indexed repository.
   - *Expected*: the files read, with syntax errors, skipped by reason and read by no language, the lines, the elements
     and the dependencies of each category, and the job that succeeded.

## Scenario: from an element to what it depends on, and on to the next

1. An administrator looks for a class by name among the elements and opens it.
   - *Expected*: where it is written, and what it depends on, with how and how often.
2. They open one of those elements and then "Used by".
   - *Expected*: the elements that depend on it, the first one among them.

## Scenario: libraries are left out of what an element depends on until they are asked for

1. An administrator opens a class from the elements.
   - *Expected*: what it depends on in the repository, no library among it, and beside the switch of libraries how many
     are left out.
2. They switch libraries on.
   - *Expected*: the library type among what it depends on, and an address that says `external=on`.
3. They close the panel and open the graph.
   - *Expected*: libraries are drawn there too, only test code is said to be left out, and the address says so.
4. They open the page of the class and reload it.
   - *Expected*: the address still says `external=on`, and the library type is still listed.
5. A second device opens that address.
   - *Expected*: the library type is listed without anything being touched.
6. The second device switches libraries off.
   - *Expected*: `external=on` is gone from its address, and the library type from the list.

## Scenario: the files that were not read say why

1. An administrator goes from the repository's page to its files.
   - *Expected*: a file that is too large, a link and a submodule each say why they were not read, and one says that it
     has syntax errors.
2. They show only the skipped files.
   - *Expected*: the three.

## Scenario: a second index keeps the first readable, and can be cancelled

1. An administrator opens a large repository and presses "Index now".
   - *Expected*: that the job waits or reads, that the results come from the earlier index and stay readable, the same numbers,
     and "Index now" disabled.
2. They cancel the job.
   - *Expected*: "Cancellation requested", then "The last index was cancelled"; the numbers and the elements of the
     first index are still there.

## Scenario: a place and a commit lead to the source control, at the indexed commit

1. An administrator opens an indexed repository.
   - *Expected*: its address, detected from the `origin` remote, and beside the commit a link to that commit's page there,
     which opens in a new tab.
2. They go to its files.
   - *Expected*: beside each path a link to the file at the indexed commit, and none beside the submodule.
3. They open a class among the elements.
   - *Expected*: beside where it is written a link to those lines of the file at the indexed commit.

No link is followed.

## Scenario: the pages of an indexed repository pass axe in the <scheme> scheme

1. An administrator opens the overview, the elements, one element, the files, the graph and one dependency, in each
   colour scheme.
   - *Expected*: no violation of the WCAG 2.0 and 2.1 A and AA rules.
