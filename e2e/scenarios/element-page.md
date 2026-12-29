# The page of one element

- **Spec**: [tests/element-page.spec.ts](../tests/element-page.spec.ts)
- **Actors**: the seed administrator, who only reads
- **Given**: the `shared` repository of [fixtures/repos.sh](../fixtures/repos.sh), indexed, with an `origin` on GitHub
  and one file too large to be read; and `maven`, a Maven build with Java and Kotlin in one package, each using the other

## Scenario: from the panel of an element to its own page, and on to what is around it

1. An administrator looks for a class among the elements, opens its panel and follows "Open page".
   - *Expected*: a page with the class as its heading, in focus, and as the document's title; what it holds and what was
     measured in view; the links to its lines in the source control at the indexed commit. The address holds the
     element's keys in its fragment.
2. They reload, then go back and forward.
   - *Expected*: the same class again; Back returns to the list, so the address took the place of the link's own.
3. They follow the path under "Written in", then go back.
   - *Expected*: the page of the file, then the class again.
4. They follow the file in the breadcrumbs, then the class in what the file holds, then go back.
   - *Expected*: each page with its own heading and address.

## Scenario: a package leads to its files and their source

1. From a class they follow its package in the breadcrumbs.
   - *Expected*: the files of the package, each a link to its page with the way to its source beside it.
2. They open a file.
   - *Expected*: the file's page, with the way to its lines.

## Scenario: a copied address brings the page again, and an element that is gone is told

1. On the page of a class they press "Copy link".
   - *Expected*: "Link copied", and the clipboard holds the address with the keys.
2. They open an address whose file is there and whose element is not.
   - *Expected*: the name the address says, that the element was removed, renamed or moved, or its parameters changed,
     and the way to the file's page.
3. They follow the search for the name.
   - *Expected*: the element list, asked for that name, which nothing matches.

## Scenario: a Java class says what it uses and what uses it

1. They open the page of a Java class that Java and Kotlin use.
   - *Expected*: what it holds; a number, not "not read", for what it depends on and what uses it; nothing about
     missing dependencies; the record it keeps among what it depends on.
2. They open "Used by".
   - *Expected*: the Java classes of its own and of another module, and the Kotlin function.

## Scenario: a file that was not read says what is not known of it

1. They open the page of a file that is too large to be read.
   - *Expected*: that its dependencies are missing; "not read", not 0, for what it depends on and what uses it.
2. They open "Used by".
   - *Expected*: that this is not known, not that nothing uses it.

## Scenario: skipping to the content keeps the address, and the page is worked by keyboard

1. On the page of a class they use "Skip to main content" with the keyboard.
   - *Expected*: the content has the focus, and the address still holds the element's keys.
2. They reach a function the class holds with Tab and press Enter.
   - *Expected*: the function's page, its heading in focus.
3. On the element list with a query in the address, they use the skip link again.
   - *Expected*: the address and the query are as they were.

## Scenario: the page of an element passes axe and fits a narrow screen in the <scheme> scheme

1. A device that prefers the scheme opens the page of a type, of a file and of an element that is gone, wide and 390 px
   wide.
   - *Expected*: axe finds nothing, and no page scrolls sideways.
