# The page of one element (`web/`)

Every element (module, package, file, type, function, value, one of a library) has a page at
`/repositories/:id/element`, with an address that can be kept. The panel stays the quick look beside a list or a picture,
and has "Open page" beside its title: a real link, so a modified click opens a new tab. A name of an element or a file in
other views leads here too.

## What it shows

- **Everything the panel shows, from one component**, `components/ElementView.tsx`, so that the two cannot drift. A new
  fact or list goes there.
- **The page lays it out in view.** What the element holds and what was measured are sections, not tabs, in two columns
  from 1200 px on and one below. What it depends on, what uses it and what stayed unresolved stay tabs.
- **What it depends on leaves libraries out at first**, as every view does ([own-and-external](own-and-external.md)).
- **What it holds is its direct children**, 20 a page, each a link to its page. A module or a package is written in no
  file, so it has no link to the source: its files are reached this way, each with its own.
- **The link beside the heading** is for whatever has a place: not a module, a package or an element of a library. Where
  there are links at all: [source-links](source-links.md).
- The heading names the element, and so does the document's title. The repository is named above it, as the way back.
- The heading takes the focus when the page comes to be about another element, Back and Forward included. After a new
  index it takes it back only where nothing else has it.

## Names lead to it

An element or a file that is named, where its id is known, is a link to its page.

- **`components/ElementLink.tsx` writes every linked name**, as a real `<a href>`, so that the status bar, the context
  menu, a middle click and a click with Cmd, Ctrl or Shift work as on any link. Where the view has a panel (`onOpen`), a
  plain click and Enter open that instead. `components/SourcePlace.tsx` writes a path: given `elementId`, its words are
  such a link, and the source icon stands beside it.
- The address comes from `components/RepositoryFrame.tsx` (`hooks/useElementPage.ts`). Outside it, or before a revision
  is known, a name is plain text.
- **A link looks like one:** a thin grey line under it at rest, at 3:1 on every surface, and the accent on pointing and
  focus (`theme.module.css`, `themeContrast.test.tsx`). Text that is not a link has no line.
- **"Written in"** leads to the page of the file, whose id is that of the holder which is a file. The icon beside it
  leads to the lines in the source control. Where the element is that file, the path is text.

**What `web/src/test/names.test.ts` checks**, by reading the sources: that `ElementName`, `CodePath` and `shortCommit`
are used by their one component; and that every `<CodeText>`, every `<SourcePlace>` without `elementId` and every
`revealHidden` written as the content of an element is listed there with the reason why it is no link.

It does **not** see a name written as bare text (`{file.name}`), one put into a translated sentence or an attribute, an
`elementId` that is there and `undefined`, an `ElementLink` without `onOpen` in a view that has a panel, or a
`QualifiedName` given a name. Those are for review.

What stays as it was, on purpose:

- Graph boxes, map tiles, the squares, headings and package buttons of the groups, and the breadcrumbs of a scope select
  or change the scope. So do the places, frames and centre of the reach picture; "Open …" under it is the link.
- A second link to the same element: the qualified name beside a name, and the line of a construct, whose file is linked
  above. The panel's title and the page's heading are the element itself.
- What is no element: the words of a group, the name of an unresolved reference.
- Where no element can hold a link: an option of a list to choose from, a tooltip, a button of a legend.
- Where the API names an element without its id: the holder of a function in the reach picture (`ReachMember.owner`), the
  file of a place (the `path` of `DependencySite` and `UnresolvedReference`), and the module of a package in a group
  (`GroupedPackage.module`).

## The address

| Form | Where it comes from |
|---|---|
| `/repositories/:id/element#key=…&in=…&name=…` | The address that lasts, and what "Copy link" copies |
| `/repositories/:id/element?revision=…&id=…` | A link within Aleph; the page replaces it with the first form |

- `key` and `in` are `key` and `fileKey` of the element ([plugins](../plugins.md) "Stable keys"), and `locateElement`
  finds it by them. `in` is left out for what is written in no file, a file included: a file's own key as `fileKey` finds
  nothing.
- **`name` is only a hint.** It is shown as text, cut to 200 characters, and nothing is decided by it.
- The keys stand in the fragment, which is never sent to a server: a key may be longer than a URL should be.
- Nothing else may write the fragment: "Skip to content" moves the focus and leaves the address as it is.
- Ids are numbered anew by each index, so the second form is good for one. Only `utils/elementAddress.ts` writes and
  reads either.
- Both forms carry `?external=on` while libraries are shown, "Copy link" included
  ([own-and-external](own-and-external.md)). It names no element.

## One revision at a time

The page reads the repository's current revision and no other, since its links lead to that revision's commit. When
another index is published, the page looks the keys up in it, and shows nothing of the earlier one while it does. It
learns of the new one as every page of a repository does: while a job is open, when the window gets the focus again, or
when a read answers 404.

## When there is no element to show

Never an error page: the frame of the repository stays, with words and the way to the element list.

- **Gone**: the revision has nothing under the keys. The page says the name of the hint, the indexed commit and date, and
  that the element was removed, renamed or moved, or its parameters changed. Where its file is there and was not read, or
  only in part, it says that instead, as the element may still be in it. It links to the page of that file, and to the
  element list asked for the name.
- The list searches names and the hint is a qualified name, so it is asked for the last part of it. A link to the list
  with `q` sets every other filter aside, as the device remembers them; what the API would refuse of it is not kept. A
  hint that was cut is not searched.
- A malformed address, an address by id from an earlier index, an id the current one has no element for, and a
  repository never indexed each say so. A repository that is not there answers as on its other pages.

## How long an address lasts

**Declarations that are alike are numbered in the order they are written** (`#2`, `#3`), so adding one before them makes
a kept address name its neighbour. Nothing on the page can tell, as both are there under their keys.

**Bounds and context parameters are in a key only where declarations are otherwise alike** ([plugins](../plugins.md)
"Stable keys"). So adding a second declaration of the same sort, receiver, name and parameter types also adds them to the
key of the first, where it has them, and an address kept from before reads as gone.

Tried on 2026-12-28 on Toadie, from commit `ee4f0961` to `3489ed58`, 40 commits and some 61,000 added lines later: of
2,500 addresses picked at random, 2,461 (98.4%) still named their element, and none named one with another name. All
types, files, packages and modules were found. Of the 39 gone, 27 have an element of the same name in the new index:
the ones read were functions and constructors whose parameters changed. A `#2` that became its neighbour keeps its name,
so this count would not show it.
