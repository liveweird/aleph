# The code map and what changes reached

- **Spec**: [tests/code-map.spec.ts](../tests/code-map.spec.ts)
- **Actors**: the seed administrator, who only reads
- **Given**: the `hub` repository of [fixtures/repos.sh](../fixtures/repos.sh), indexed. Six files in two packages use
  `Rates.kt`. Two of its three changes were made in the private `base` and reached all six; one was made in `rare`, which
  one file uses

## Scenario: the map shows where the changes that reached many are, and goes into a package

1. An administrator follows "Map" from the repository's page.
   - *Expected*: seven files, `Rates.kt` in a stronger colour, `North.kt` in that of 0, and a line saying that test code
     is not shown.
2. They choose "Used by".
   - *Expected*: `Rates.kt` with 6, and the measure in the address.
3. They double click the package of the desks, then go back.
   - *Expected*: only the files of the package, then the whole repository again.

## Scenario: a file of the map says what its changes reached, and through what

1. An administrator opens `Rates.kt` from the map, its tab "Measures", and follows "Show what its changes reached".
   - *Expected*: `base` with two changes and six files, none of them by direct use, and `Rome.kt` reached by three.
2. They choose `rare`.
   - *Expected*: `North.kt` steps back, `Rome.kt` does not.
3. They read the list under the picture.
   - *Expected*: two commits, each with how many files it reached and through what.
4. They follow `base` in the first of them.
   - *Expected*: the panel of that function.

## Scenario: the list has the same files, the strongest first

1. An administrator follows the first name of the list beside the map, closes the panel, and follows "The whole list".
   - *Expected*: first the panel of `Rates.kt`, then the element list with the view "Shared code that keeps changing" pressed, seven files, `Rates.kt` first
     with both of its changes that reached many.

## Scenario: the graph marks each file with a chosen measure

1. An administrator opens the graph at the level of files and chooses the mark "Used by".
   - *Expected*: 6 on `Rates.kt` and 0 on `North.kt`, in the boxes and in their names.

## Scenario: the pictures pass axe in the <scheme> scheme

1. An administrator opens the map, the reach of a file, the same with a function chosen, and the marked graph, in each
   colour scheme.
   - *Expected*: no violation of the WCAG 2.0 and 2.1 A and AA rules.
