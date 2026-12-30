# Our own code and libraries (`web/`)

A dependency is internal when both ends are written in the repository, and external when one is not. Both are worth
knowing, and the external ones must be easy to leave out everywhere. The pages call what is declared outside the
repository **libraries**.

## One choice

Whether libraries are shown is one choice for every page and every repository, with two states, kept on the device
(`aleph.viewSettings.shown.external`, `hooks/useShownExternal.ts`). It starts without them.

- **A view that can show external elements reads `useShownExternal`**, says what it leaves out, and keeps no choice of
  its own. All who read it on one page follow a change at once.
- **The control is hidden where it would change nothing**, never shown disabled: a disabled switch would suggest that the
  page could show libraries.
- **The switch changes no number.** Stored counts and measures stay as [model](../model.md) says; only rows and boxes are
  left out, each time with a sentence.
- **It never changes what a query finds**, only what of the answer is shown
  ([query-language](../query-language.md)). An answer of nothing but libraries says so and offers to show them.
- Test code has switches of its own, not one for every page.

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
| Line panel, package chooser, groups, code map, reach, change together, overview | No switch: only own code or files are there, or both are said apart |

## What an element depends on

`components/ElementRelations.tsx` asks `listElementDependencies` with `external=false` while libraries are off, and
`components/ShownSwitch.tsx` says how many the answer left out. The counts of the element do not change, and its hint
says that they count libraries whatever is switched off. Where nothing but libraries is there, the empty list says that
nothing else **in this repository** was found, not that there is no dependency.
