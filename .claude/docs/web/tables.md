# The page of the tables in the web app (`web/`)

Who reads and writes the tables of a repository, and how the tables refer to each other:
`/repositories/:id/tables`. What is answered: the contract, `getTables` and `getTableUses`. Which kinds are tables, and
which dependencies read, write and refer to one, the plugins say ([plugins](../plugins.md)); the page names none.

## Two pictures and a panel (`pages/RepositoryTables.tsx`, `components/RepositoryTablesView.tsx`)

- **The pictures come first.** "The same as a table" (`components/TablesList.tsx`) repeats their facts, closed until
  asked for.
- **Sentences above them** say what stands out (`components/TableFindings.tsx`, `utils/tables.ts` `findingsOf`). They
  count certain uses and say candidates apart. Where the uses were cut they name no table as unused.
- **A side panel** (`components/TableUsePanel.tsx`), under the picture on a narrow screen, shows the chosen table: the
  files that write and read it by package, the declarations in each, and "Refers to" and "Referred to by".
- **No source code is shown**, only names, places and what a use rests on (`note`).

## Who uses them (`components/TableUseMatrix.tsx`, ported from Toadie's matrix)

- **A row is a table, under the package that declares it. A column is a package that uses one.** Packages that declare
  tables come first, in the order of the rows, so that their own cells, the grey ones, make a diagonal.
- **A mark is a circle for reads and a square for writes, larger for more declarations.** It is filled where at least
  one use of that sort is certain and hollow where all are candidates. Both numbers are in the cell's hint and hidden
  text.
- **Columns are paged at 24, rows never.** With pages, a last column sums the hidden ones, so no row looks unused. It
  stays in view at the far edge.
- The head and the names of the rows stay in view. Where every column fits, the page scrolls; where not, the matrix
  scrolls in a region of its own.
- "Only tables used outside their package", and the package at the head of a column, filter the rows.

## How they relate (`components/TableRelationsPicture.tsx`, `utils/tableRelationsLayout.ts`)

- Tables that only refer stand in a list by package; those referred to are boxes right of it, by how far their own
  references go. The layout is our own and depends on the facts and the width alone: boxes narrow to fit, and
  the picture scrolls only below the narrowest.
- A line is dashed where every relation behind it is a candidate. Pointing at a table, moving to it or choosing it
  leaves its lines bright.
- A join table has a line to both tables it joins. A table's relation to itself is in the panel alone. Tables with no
  relation are listed under the picture; relations with no table to start from are counted there.

## Names, keys and the address

- **A plain click on a table's name chooses it**; a modified one opens its element page. Names in the panel open the
  element's panel. Two tables of one name are told apart by what each is written in.
- **Each picture is one stop for the Tab key** (`hooks/useOneTabStop.ts`); the arrow keys move between its names.
- The address is `?revision&view=relations&table&package&outside=on` (`hooks/useTablesAddress.ts`). The view and the
  filters are steps for Back, the chosen table is not. An address of another revision drops the choices and says so.
- "Count tests too" is kept on the device (`tables.tests`). Off sends `test=false`.

## When there is nothing to draw

- No table found: the page names the plugins that have a table kind, and says that a table made only by a migration is
  not read.
- A revision whose `components` have none of those plugins was made without them: the page says to index again.

## Reached from elsewhere

The tabs of a repository, the command palette while on a repository's pages, and "Who uses this table" on a table's
element panel and page (`components/ElementView.tsx`).

## Marks and colours

Reads take `--aleph-chart-bar`, writes `--aleph-table-write` (`themeVariables.ts`). `themeContrast.test.tsx` checks both
against a cell and a table's own cell in both schemes.
