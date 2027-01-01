# The tables and who uses them

- **Spec**: [tests/tables.spec.ts](../tests/tables.spec.ts)
- **Actors**: the seed administrator, who only reads
- **Given**: the `tables` repository of [fixtures/repos.sh](../fixtures/repos.sh), indexed, with the uses counted by hand
  in [fixtures/tables.expected.mjs](../fixtures/tables.expected.mjs). Five tables: `users`, `orders` and `archive` in
  `shop.data`, `customers` and `invoices` in `shop.billing`. `shop.report` reads `orders` and may read `users`. One test
  writes `users`. And `hub`, which has no table

## Scenario: the tables of a repository show who reads and writes each, and what is only possible apart

1. An administrator follows "Tables" from the repository's page.
   - *Expected*: a column each for `data`, `billing` and `report`, and the tables as rows under their packages.
2. They read the rows of `users` and `orders`.
   - *Expected*: each cell says how many declarations read and write. The use of `users` from `report` is said to be a
     candidate, in the cell and in its hint, and its mark is not filled while a certain one is.
3. They read the sentences above the picture.
   - *Expected*: one table read outside its package, and one more by candidates only.

## Scenario: a chosen table shows its files and declarations, and its address keeps it

1. An administrator chooses `users`.
   - *Expected*: beside the picture, the files that write and read it, with "possibly in 1 more", and `buyer`, which
     refers to it.
2. They open the declarations of both files.
   - *Expected*: each with its line. `COUNTED` is marked as a candidate, and what it rests on is said.
3. They reload the page.
   - *Expected*: the table is in the address and is still chosen.

## Scenario: only the tables used outside their package are listed when asked

1. An administrator switches "Only tables used outside their package" on.
   - *Expected*: `users` and `orders` alone, and the choice in the address.
2. They go back.
   - *Expected*: every table again, and the switch off.

## Scenario: what the tests do to a table is counted when asked, and the choice is kept

1. An administrator chooses `users` and switches "Count tests too" on.
   - *Expected*: one writing declaration more, and the file of the test among those that write.
2. They reload the page.
   - *Expected*: still on.

## Scenario: a package at the head of a column leaves the tables it uses, until it is released

1. An administrator presses `report` at the head of its column.
   - *Expected*: `users` and `orders` alone, a line that says why, and the package in the address.
2. They press it again.
   - *Expected*: every table again.

## Scenario: the other picture shows which table refers to which, and a table with no relation

1. An administrator chooses "How they relate".
   - *Expected*: two lines, two tables that one refers to, and `archive` listed apart as having no relation.
2. They press `orders` and `customers` in the picture, then `archive` under it.
   - *Expected*: each is chosen in turn.

## Scenario: a table's own page leads back to who uses it

1. An administrator chooses `users`, opens its element from the panel, and that element's page.
   - *Expected*: the page of `users`.
2. They follow "Who uses this table".
   - *Expected*: the page of the tables with `users` chosen.

## Scenario: a repository without tables says why there are none

1. An administrator follows "Tables" from the page of `hub`.
   - *Expected*: that no table was found, which plugins find them and that a table made only by a migration is not read.
     No picture is offered.

## Scenario: each picture is one stop for the Tab key, and the arrows move between its names

1. With the focus on the last name above the matrix, an administrator presses Tab.
   - *Expected*: the first name of the matrix.
2. They move with the arrows to `users`, press Tab and then Shift and Tab.
   - *Expected*: the focus leaves the whole matrix, and returns to `users`.
3. They press Enter.
   - *Expected*: `users` is chosen.
4. In the other picture they press Tab, an arrow and Tab.
   - *Expected*: one name of the picture, another one, and then out of the picture.
