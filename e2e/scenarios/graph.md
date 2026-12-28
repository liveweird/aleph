# Dependency graph

- **Spec**: [tests/graph.spec.ts](../tests/graph.spec.ts)
- **Actors**: the seed administrator (reads only, but for indexing again)
- **Given**: the repository `shared` of [fixtures/repos.sh](../fixtures/repos.sh), whose dependencies are counted by hand in
  [fixtures/shared.expected.mjs](../fixtures/shared.expected.mjs), and `redrawn`, a copy of it that only this spec uses;
  and `mixed`, with a server in Kotlin and a web app in TypeScript and JavaScript

## Scenario: the graph opens on packages and says what it leaves out

1. An administrator follows "Open the graph" from a repository's page.
   - *Expected*: the packages of the whole repository, with the three lines between those of the code and their counts,
     each of which can be pressed; that libraries and test code are left out, and how many references are unresolved.
2. They press "Show libraries and test code".
   - *Expected*: the test package and the package `kotlin` appear, and nothing is said to be left out.

## Scenario: a web app stands beside its server, by its folders

1. An administrator opens the graph of a repository with a Kotlin server and a web app.
   - *Expected*: the package of the server and the folders of the web app.
2. They click the line from the folder of the pages to that of the API.
   - *Expected*: a panel with both ends and the places in the page's file, although it imports through `index.ts`.

## Scenario: an element opens into what it holds, and Back returns

1. An administrator double-clicks a package.
   - *Expected*: its files, what they depend on marked as outside the scope, the scope in the breadcrumbs, and one
     unresolved reference.
2. They press the browser's Back.
   - *Expected*: the packages of the whole repository.
3. They focus the package, press Shift+Enter, and then "Whole repository" in the breadcrumbs.
   - *Expected*: the same files, then the files of the whole repository.

## Scenario: an edge lists the places that make it, with their file and line

1. An administrator opens a package and clicks the line from a file to another package.
   - *Expected*: a panel with both ends and every one of the seven places, each with its file and line.
2. They press Escape.
   - *Expected*: the panel closes.

## Scenario: filters that hide every dependency say so, and can be undone

1. An administrator switches off every certainty.
   - *Expected*: "Every certainty is switched off." in place of the graph.
2. They press "Back to the default filters".
   - *Expected*: the lines are back.
3. They leave only "candidate" on, which no line between these packages is.
   - *Expected*: the packages without a line, and "No dependency is left after the filters on dependencies."

## Scenario: an address of an older index starts from the top and says so

1. An administrator opens a package of a repository and keeps the address. The repository is indexed again.
2. They open the address.
   - *Expected*: "A newer index replaced the one in the address, so the graph starts from the top.", for the new index.
3. They open an address of an element that the index does not have.
   - *Expected*: "That place is not in this index, so the graph starts from the top."
