# The page of the endpoints in the web app (`web/`)

Which endpoints a repository has and which tables each of them can lead to: `/repositories/:id/endpoints`. What is
answered: the contract, `getEndpoints` and `getEndpointWays`. Which kinds are endpoints and what serves one, the plugins say
([plugins](../plugins.md)); the worker follows the ways, and the page names no language and no framework.

## By path (`pages/RepositoryEndpoints.tsx`, `components/RepositoryEndpointsView.tsx`)

- **A tree of paths against methods** (`components/EndpointPathTree.tsx`, `utils/endpoints.ts`). A row that nothing
  branches from is joined with the parts under it; a trailing slash and a part that could not be read (`…`) stay rows of
  their own, so two of them are never taken for one path. Literal parts come before parameters.
- **Rows start closed, but one that holds more than half of the endpoints of its level starts open**, as a row that is
  alone there does, at every level and in each module's tree: beside a `/healthz`, an `/api/v1` that holds nearly all
  would else leave little to see. A closed row sums the tables of everything below it and counts the endpoints in each
  cell; a press on a mark opens it. The rows over a chosen endpoint are opened.
- **Columns** are GET, POST, PUT, PATCH, DELETE where present, other methods by name, then "any method" and "method not
  read". With more than one module each has a heading row, the largest first.
- **A mark is a circle for reads and a square for writes, larger for more tables**, hollow where every one is only
  possible. It is the mark of the tables page (`components/TableUseMark.tsx`), fed with counts of tables. A table that
  is surely reached is not counted as possible as well. The words of a cell are in its hint and hidden text.
- **Endpoints of one method, path and module share a cell** with `×2`; the panel tells three of them and names the rest.
- The chosen cell has a frame, not a fill, so that its marks stand on the ground they have everywhere
  (`themeContrast.test.tsx`).
- **"The same as a table"** (`components/EndpointsList.tsx`) repeats the facts of the filtered tree, every table by name,
  closed until asked for.
- **The cells are memoised plain `td`s**: one press handler on the tree serves them all.
- The tree is one stop for the Tab key; the arrow keys move between names and marks (`utils/endpoints.ts` `treeMove`).
  It scrolls in a region of its own only where it does not fit. That region is positioned, or the hidden words of the
  cells would widen the page.

## The panel of one endpoint (`components/EndpointPanel.tsx`, `components/EndpointWayPanel.tsx`)

- Where it is written, what runs it, what it leads to in words, and **the way to each table** as a tree of functions
  (`utils/endpoints.ts` `waysOf`). Each name is a link; a function's type is not named again under itself; a step's
  place is its hint. **No source code is shown.**
- **A step says how it is reached** where that is not a plain call: "in a subtype" (a method of the same name below,
  whether the type above is an interface or a class), "declared inside", and "possible", which also has a dashed elbow.
- **A table is a chip** where its way ends, with how many other functions use it so. A read and a write by unequal
  numbers of functions are two chips.
- **The tables shown are those the list says the endpoint leads to**, so the panel never counts other than the marks.
  One whose way did not fit (no `step`) is named under "No way is shown to".
- With no table, the ways to the nearest types and files the endpoint passes are drawn, 16 at most.
- The line under the tree says what a way is not: a request may not take it, since no condition is looked at.
- A way is asked for only where an endpoint was followed and leads to a table or passes something.

## Four things that are kept apart

Each has its own words, and none is shown as another:

| State | In the tree | In the sentences |
|---|---|---|
| The ways are not known (`waysKnown` false) | nothing is drawn: "Index again" | none |
| An endpoint was not followed (`followed` false) | `?` | counted on their own; no table is called unreached |
| An endpoint was followed only in part (`cut`) | `+` | the same |
| Followed, and no table found | a small grey dot | "Aleph found no table" |

## What the sentences may say (`components/EndpointFindings.tsx`, `utils/endpoints.ts` `findingsOf`)

- They are about the listed endpoints, and say so where the list was cut (`totalEndpoints`).
- "Can write" counts sure ways; possible ones are said apart. Aleph says that it found none, never that there is none.
- A table is called unreached only where every endpoint and table is listed, followed and whole, and test tables never.
- What is declared twice leaves out methods and paths that could not be read whole.
- With no table in the revision there is no "Only GET that can write", and the sentences about writes give way to one.

## The address

`?revision&endpoint&q&write=on` (`hooks/useEndpointsAddress.ts`). Starting to filter and "Only GET that can write" are
steps for Back; typing on and choosing an endpoint are not. An address of another revision drops the chosen endpoint and
says so. "Count tests too" is kept on the device (`endpoints.tests`); off sends `test=false`.
