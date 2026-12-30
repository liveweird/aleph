# Measures in the web app (`web/`)

How the pages of one repository show what was measured: the "Measures" section of the overview, the columns and views of
the element list, and the "Measures" tab of the element panel, which on the [page of an element](element-page.md) is a
section in view. What the numbers mean: [model](../model.md).

## What is said and what is not

- **Not measured is never 0.** `utils/measures.ts` says why a revision has nothing: no file was read, which never asks
  to index again, or it was not measured. A group absent from an element is "not measured".
- **Nothing found is none only where it was looked for.** The server says it of every element (`referencesRead`): of one
  written in a file, by that file; of a module or package, by whether any file inside it was read for its references. "Used
  by", "Depends on" and "Unresolved" then say "not read" and never 0, in the list, on the page and in what an element
  contains. It cannot be told from missing fan numbers: a source set never has any. A package that also holds Kotlin shows
  the numbers of the Kotlin.
- **A total where files were not read is a lower bound**, and the overview, the element list and the panel say so.
  Which package holds an unread file is not known, so the words speak of the revision.
- **Candidates are never added** to the sure numbers. `components/CertainCount.tsx` shows both.
- **One score per function.** It is always `components/Score.tsx`, which says the part of it that stands in lambdas
  beside it, unless that is 0.
- **No verdict.** No colour, word or threshold judges a function; a score is placed within its own repository. The shades
  of the [code map](code-map.md) say how much, in one hue, and not how bad.
- **Changes** are `Changes` (the commits that changed it) and `Recent changes` (the same, fading), always side by side.
  Without a complete history the reason is said (`missingChangesLabel`), and an element whose beginning is not known is
  "not measured". The share of fixes shows from 5 commits of a known kind on (`FEWEST_FOR_SHARE`), and with the number of
  those of an unknown kind.
- **"Index again" only where it would help** (`missingGroupLabel`): where the references of no file were read, another
  run ends the same way.

## The views of the element list

- `utils/elementViews.ts` holds them: each is filters and an order, and a line saying why an item is where it is. The
  list starts with "Most depended on": types by fan-in, without test code.
- "Hotspots" orders functions by the lower of two places, that of their score and that of their recent changes, and shows
  both numbers and neither the places nor their combination. The panel says the place in words.
- "Shared code that keeps changing" orders files, not types, by their recent changes that reached at least 5 others:
  a function shared outside any type would be missing from a list of types. Its column shows the fading number and, beside
  it, all of them; it is there only where files or types can be in the list, because nothing else has it.
- `components/ElementsLeftOut.tsx` has a sentence for every filter that leaves something out, set by a view or by hand,
  and a button. "Show everything" takes all of them away; where only holders of code or test code are left out, the
  button says that instead. A new filter brings its sentence.
- The list has no filter by where an element is declared. Libraries are shown or not by the one choice of every page
  ([own-and-external](own-and-external.md)), which a view leaves as it is.
- What the numbers of a column are is said by `components/ColumnHelp.tsx`, a button in the column's header, so that
  only two lines stand above the table: what the view shows and what is left out.
- `?view=` in the address, as the overview's links have it, is put into what the device remembers of the list, once. So is
  `?files=`, the files by one measure, which the code map links to as its whole list.
- **A measure the revision lacks** changes what is shown, never silently: without fan numbers (`measures.fanCounted`)
  the list counts places, under columns of their own; without scores it is ordered by name.

## The commits of an element

The part "Changes" of the "Measures" tab opens into the commits it counted: first line, kind, date, id. They are fetched
when it is opened. No author is shown, because this is about the code.

## The chart

- `components/ScoreHistogram.tsx` is a lazy chunk, so that recharts stays out of every other page.
- One series in `--aleph-chart-bar`, the accent, and no legend. A range with a few functions still shows a sliver.
- To a screen reader it is one image. Every number in it is also in the text or in a table on request.
- happy-dom lays nothing out, so a test replaces the chart with `test/chartStub.tsx`.
