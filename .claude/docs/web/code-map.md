# The code map and the reach of a file in the web app (`web/`)

Two pictures of where changes go: `/repositories/:id/map` and `/repositories/:id/map/reach`. What the numbers mean:
[model](../model.md). What is answered: the contract, `getCodeMap` and `getElementReach`.

## The code map (`pages/RepositoryMap.tsx`, `components/RepositoryMapView.tsx`, `components/CodeMap.tsx`)

- **Area is the lines of a file, colour one measure.** Nested rectangles: modules, in them packages, in them files. It
  opens on the recent changes that reached many, although most of it is then pale: that few files stand out is the news.
- **The steps are fixed** (`utils/mapMeasures.ts`), so that a shade means the same in every repository. One hue in five
  shades, a grey for 0, and hatching for what was not measured, which is never the palest shade. The inks on the shades
  are checked by `themeContrast.test.tsx`.
- **Colour is never the only sign.** The 8 strongest carry their number, the 10 strongest are listed beside the map, and
  every tile says its number in its name and its hint.
- **A name is written whole or not at all**, broken only between its words (`nameLines`).
- **The layout is our own** (`utils/codeMapLayout.ts`, a squarified treemap), and the tiles are HTML buttons: the charting
  library's treemap has no headers and no keyboard. It depends on nothing but the sizes, so another measure moves nothing.
- **A click opens the panel, a double click on a package goes into it.** The scope, the measure and the revision stand in
  the address (`hooks/useMapAddress.ts`); an address of another revision returns to the top and says so.
- **"The whole list"** is the element list with the files, ordered by the measure shown (`?files=`).
- **One stop for the Tab key**; the arrow keys go to the nearest place in their direction, Enter opens it.
- **What is left out is said**: test code, off at first; files past the 2,000 largest; tiles too small to be seen.

## The reach of a file (`components/RepositoryReachView.tsx`, `components/ReachPicture.tsx`)

- **The functions and values that changed stand in the middle, the files they reached on both sides**, grouped by what
  holds them. A line is as thick as the number of changes that went along it. Strong: the file uses what was changed.
  Faint, and dashed once chosen: it uses something in the file that uses it.
- **It is drawn by hand** (`utils/reachLayout.ts`) and not by the dependency graph's canvas: here the order carries the
  meaning, the strongest first.
- **The 16 strongest functions, and the rest folded into one row.** A large file is a tangle until something is pointed
  at, which shows its own lines alone; a click keeps them.
- **Narrower than 760 px it scrolls**, because three columns cannot be read in less.
- The files offered are the 100 with the strongest recent reach, without test code. A link may name another file.
- Under it are the commits that reached many, each with how many files and through what most.

## Both

- An accessible name holds what is written on the button, the number too: axe asks for it, and so does a person who
  speaks to the page.
- Not measured is never "none": `missingMeasureLabel` says why the revision lacks a measure, on the map, on the reach page
  and under the graph's marks.
- The commits, the panel and the notices are the ones of the other pages.
