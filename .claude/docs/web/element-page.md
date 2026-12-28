# The page of one element (`web/`)

Every element (module, package, file, type, function, value, one of a library) has a page at
`/repositories/:id/element`, with an address that can be kept. The panel stays the quick look beside a list or a picture,
and has "Open page" beside its title: a real link, so a modified click opens a new tab. Names in other views still open
the panel only.

## What it shows

- **Everything the panel shows, from one component**, `components/ElementView.tsx`, so that the two cannot drift. A new
  fact or list goes there.
- **The page lays it out in view.** What the element holds and what was measured are sections, not tabs, in two columns
  from 1200 px on and one below. What it depends on, what uses it and what stayed unresolved stay tabs.
- **What it holds is its direct children**, 20 a page, each a link to its page. A module or a package is written in no
  file, so it has no link to the source: its files are reached this way, each with its own.
- **The link beside the heading** is for whatever has a place: not a module, a package or an element of a library. Where
  there are links at all: [source-links](source-links.md).
- The heading names the element, and so does the document's title. The repository is named above it, as the way back.
- The heading takes the focus when the page comes to be about another element, Back and Forward included. After a new
  index it takes it back only where nothing else has it.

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
- Ids are numbered anew by each index, so the second form is good for one. Only `utils/elementAddress.ts` writes and
  reads either.

## One revision at a time

The page reads the repository's current revision and no other, since its links lead to that revision's commit. When
another index is published, the page looks the keys up in it, and shows nothing of the earlier one while it does. It
learns of the new one as every page of a repository does: while a job is open, when the window gets the focus again, or
when a read answers 404.

## When there is no element to show

Never an error page: the frame of the repository stays, with words and the way to the element list.

- **Gone**: the revision has nothing under the keys. The page says the name of the hint, the indexed commit and date, and
  that the element was removed, renamed or moved, or its parameters changed. It links to the page of its file where that
  is still there, and to the element list asked for the name.
- The list searches names and the hint is a qualified name, so it is asked for the last part of it. A link to the list
  with `q` sets every other filter aside, as the device remembers them.
- A malformed address, an address by id from an earlier index, an id the current one has no element for, and a
  repository never indexed each say so. A repository that is not there answers as on its other pages.

## A limit

**Declarations that are alike are numbered in the order they are written** (`#2`, `#3`), so adding one before them makes
a kept address name its neighbour. Nothing on the page can tell, as both are there under their keys.
