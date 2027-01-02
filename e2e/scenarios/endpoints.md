# The endpoints and the tables they lead to

- **Spec**: [tests/endpoints.spec.ts](../tests/endpoints.spec.ts)
- **Actors**: the seed administrator, who only reads
- **Given**: the `endpoints` repository of [fixtures/repos.sh](../fixtures/repos.sh), indexed, with its answer counted by
  hand in [fixtures/endpoints.expected.mjs](../fixtures/endpoints.expected.mjs). Seven endpoints of Ktor and Jakarta REST,
  `GET /users` written twice, one of them writing; `GET /orders/latest` goes through an interface with two
  implementations. Six tables, of which no endpoint comes to `carts`. And `hub`, which has no endpoint

## Scenario: the endpoints of a repository are listed by path with what each can lead to, and what stands out

1. An administrator follows "Endpoints" from the repository's page.
   - *Expected*: a row for each path, a column for GET and one for POST, and in each cell what can be written and read,
     or that no table was found.
2. They read the sentences above the picture.
   - *Expected*: how many endpoints lead to a table, the one GET that can write, those that write most, the table no
     endpoint is seen to lead to with the caveat that a way may be missed, and the method and path declared twice.

## Scenario: an endpoint chosen with the keys shows the way to its tables, what is only possible drawn and told as such

1. With the focus on the last name above the tree, an administrator presses Tab, moves down twice and presses Enter.
   - *Expected*: `GET /orders/latest` is chosen, with the lines it is followed from and what it can possibly read.
2. They read the way.
   - *Expected*: from the handler through the method of the interface to its two implementations, each with its table,
     "in a subtype" and "possible". The line to a possible step is as thin and of the colour of a sure one, and dashed.
3. They reload the page.
   - *Expected*: still chosen.

## Scenario: a table's name leads to the endpoints of the table, and Back returns

1. An administrator presses the mark of `GET /users`, and `users` on a way.
   - *Expected*: "By table", with the endpoints that can write and read `users`, and the focus on its heading.
2. They press `carts`.
   - *Expected*: that no endpoint was found, and that a way may be missed.
3. They press the head of the column `/orders`.
   - *Expected*: "By path" with the paths that have it, and the focus on its heading.
4. They go back twice.
   - *Expected*: "By table" with `carts`, then "By path" with `GET /users` still chosen.

## Scenario: only the GET endpoints that can write are left when asked, until Back

1. An administrator switches "Only GET that can write" on.
   - *Expected*: `/users` alone, and the choice in the address.
2. They go back.
   - *Expected*: every path again, and the switch off.

## Scenario: an endpoint's page, a table's panel and the command palette lead to the endpoints

1. An administrator opens the element of `GET /invoices` from its panel, then its page, and follows "What this endpoint
   leads to".
   - *Expected*: the page of the endpoints with it chosen.
2. On the page of the tables they choose `orders` and follow "Which endpoints lead to it".
   - *Expected*: "By table" with `orders`, which one endpoint can possibly read, two steps away.
3. On the repository's page they press Ctrl K and pick "Endpoints".
   - *Expected*: the page of the endpoints.

## Scenario: a repository without endpoints says why there are none

1. An administrator follows "Endpoints" from the page of `hub`.
   - *Expected*: that no endpoint was found, which plugins find them and that other frameworks are not read. No picture
     is offered.
