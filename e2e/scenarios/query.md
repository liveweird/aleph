# Asking with a query

- **Spec**: [tests/query.spec.ts](../tests/query.spec.ts)
- **Actors**: the seed administrator (reads only)
- **Given**: the repository `shared` of [fixtures/repos.sh](../fixtures/repos.sh), whose dependencies are counted by hand in
  [fixtures/shared.expected.mjs](../fixtures/shared.expected.mjs)

## Scenario: a wrong query is marked and explained, in English and in Polish

1. An administrator opens "Query" on the element list and types a query with a label that does not exist.
   - *Expected*: the word is underlined, and a line says where the fault is and which label was probably meant.
2. They do the same on a device set to Polish.
   - *Expected*: the same mark, with the words in Polish.

## Scenario: a query is listed, then drawn, and Back returns

1. An administrator types a query for the classes that implement one interface, and runs it.
   - *Expected*: "The query found 3 elements." and their rows.
2. They follow "Show in the graph".
   - *Expected*: the same query, the three elements and the lines from the classes to the interface.
3. They double-click the interface.
   - *Expected*: the graph of what is inside it, without the query.
4. They press the browser's Back twice.
   - *Expected*: the picture of the query, then the list of its answer.

## Scenario: what nothing calls is drawn as a picture of groups, not as one line

1. An administrator opens the graph with a query for what nothing calls.
   - *Expected*: the elements in several columns and rows, and that none found is not proof.
2. They open the graph with a query for two classes and a method of each.
   - *Expected*: each class in a frame under its name, with its method.

## Scenario: both pages with a query pass axe in the <scheme> scheme

1. An administrator opens the element list, then the graph, with a query, in the light or the dark scheme.
   - *Expected*: axe finds nothing on either.
2. They open both with a query that is refused.
   - *Expected*: the explanation, and axe finds nothing.

## Scenario: every example the editor offers is a query the server finds nothing wrong with

1. Each query of the editor's examples is sent to the running server to be checked.
   - *Expected*: no finding for any.
