# How hard the code is to read

- **Spec**: [tests/measures.spec.ts](../tests/measures.spec.ts)
- **Actors**: the seed administrator, who only reads
- **Given**: the `shared` repository of [fixtures/repos.sh](../fixtures/repos.sh), indexed. Its hardest function is
  `discount`, with a cognitive score of 7 counted by hand

## Scenario: from the hardest function on the overview to the lines that make it so

1. An administrator opens the repository's page.
   - *Expected*: a section "Measures" that names `discount` as the hardest to read, with its score, and the spread of
     the scores as a chart.
2. They ask for the numbers of the chart.
   - *Expected*: a table with one function of score 7.
3. They middle click the name `discount`, then click it with Cmd or Ctrl.
   - *Expected*: the function's page in a new tab each time; the repository's page stays as it was, with no panel.
4. They press Enter on the name, and open the tab "Measures".
   - *Expected*: its scores and depth, and the constructs that add to it, two of them on line 7.
5. They ask for its commits.
   - *Expected*: the one commit that changed it after it was made, by the first line of its message.

## Scenario: the views of the element list, reached from the overview and chosen on the page

1. An administrator follows "Show the list" under "Hardest to read".
   - *Expected*: the element list with that view pressed and `discount` first.
2. They choose "Most depended on", then "Hotspots", then "Hardest to read" by keyboard, and reload.
   - *Expected*: the list says what it leaves out, the only function that ever changed leads the hotspots, and the chosen view is still pressed after the reload.

## Scenario: the measures pass axe in the <scheme> scheme

1. An administrator opens the overview with the chart's table, a view of the elements and one element's measures, in
   each colour scheme.
   - *Expected*: no violation of the WCAG 2.0 and 2.1 A and AA rules.
