# Our own code and libraries (`web/`)

A dependency is internal when both ends are written in the repository, and external when one is not. Both are worth
knowing, and the external ones must be easy to leave out everywhere. The pages call what is declared outside the
repository **libraries**.

## One choice

Whether libraries are shown is one choice for every page and every repository, with two states, kept on the device
(`aleph.viewSettings.shown.external`, `hooks/useShownExternal.ts`). It starts without them.

- **A view that can show external elements reads `useShownExternal`**, says what it leaves out, and keeps no choice of
  its own. All who read it follow a change at once, one made in another tab included (the `storage` event).
- **A paged list starts again at its first page** (`useFirstPageOn`). Where the row that opened a panel is gone
  when the panel closes, the focus goes to the main content.
- **A view that cannot show libraries has no control**, not a disabled one, which would suggest that it could. "Depends
  on" of an element of the repository always has its switch: whether it changes anything is known only from the answer.
- **A button that offers back what is left out switches on only what its words name.**
- **The switch changes no number.** Stored counts and measures stay as [model](../model.md) says; only rows and boxes
  are left out, each time with a sentence.
- **It never changes what a query finds**, only what of the answer is shown
  ([query-language](../query-language.md)). An answer of nothing but libraries says so and offers to show them.
- Test code has switches of its own, not one for every page.

## The address

- **An address of the graph of a scope or of a query, of the element list and of the page of an element says
  `external=on` exactly while libraries are shown**, and says nothing while they are not. The groups do not.
- **A link that says so is read once**, when the document loads (`rememberShownFrom` in `main.tsx`), and the device then
  remembers it. A reload, and Back or Forward from another document, open no link: there the device's choice counts.
- From then on the switch leads and the address follows (`useShownInAddress`), by `replace`: never a step in the
  history. Back and Forward never change the choice; an entry that disagrees is corrected. So the link to the page one
  is on replaces the entry where the address differs from it by this parameter only, the period it carries aside
  (`RepositoryNav`).
- **The period of history lives in the same search** (`hooks/usePeriod.tsx`, `measures.md`). Each writer keeps the
  other's parameters, in either order. The lasting address that "Copy link" gives says `external=on` where libraries are
  shown and never a period. A list starts at its first page when either of the two changes (`useFirstPageOn`).
- **A known gap:** a link from somebody without libraries says nothing, so a reader whose device has them on sees them
  on. That is more than the sender saw, with the switch visibly on.
- An address without the parameter shows the device's choice. Any other value of `external` says nothing. A panel over a
  page without the switch writes no address.
- **Nothing else writes this parameter.** What rebuilds an address leaves it out and `useShownInAddress` puts it back.
  Of two moves in one pass the later one holds, so call it before the page's own effects that rewrite the address.

## The views

| View | With the choice |
|---|---|
| Graph of a scope | A switch in the filters; a line says that libraries are left out. A graph inside a library offers to show them |
| Picture of a query | The same switch in the filters; how many of the answer are left out |
| List of a query | A switch over the list, with how many of the answer are left out |
| Element list by filters, its views included | A switch in the filters; a sentence says that only what the repository declares is listed |
| "Depends on" of an element, in its panel and on its page | A switch over the list, with how many are left out |
| "Used by", "Unresolved", "Contains" | No switch: nothing there to leave out, or all of it is what was asked for |
| Page or panel of a library element | No switch: the page is about it |
| Line panel, package chooser, groups, code map, reach, change together, overview, tables | No switch: only own code or files are there, or both are said apart |

## What an element depends on

`components/ElementRelations.tsx` asks `listElementDependencies` with `external=false` while libraries are off, and
`components/ShownSwitch.tsx` says how many the answer left out. The counts of the element do not change, and its hint
says that they count libraries whatever is switched off. Where nothing but libraries is there, the empty list says that
nothing else **in this repository** was found, not that there is no dependency.
