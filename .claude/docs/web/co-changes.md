# Files that change together in the web app (`web/`)

How the page "Change together" and the element panel show the pairs of files that keep changing together. What a pair is
and what is counted: the contract, `listCoChanges`, and [model](../model.md).

## What is said and what is not

- **An observation, never a verdict.** Two files "changed together in N commits". No colour, word or combined score
  judges a pair, and nothing says it should not be so.
- **A share never stands as a percentage alone**: "8 of 10 (80%)", one for each of the two files.
- **Absence proves nothing.** Beside the list: a pair is listed from 5 shared commits on, how many commits were counted,
  how many were too large, and that the weakest pairs were left out where they were.
- **One order**, the server's: by the smaller of the two shares. It is said, and no header sorts.
- **Not counted is not none.** Without `history.coChanges` there is no table, only why (`historyGapLabel`, else "index
  again"). Counted and nothing to show is an `EmptyState`.
- **Unknown is not nothing.** `dependency` is said as "joined", "perhaps", "nothing found" or "cannot be told", and
  explained by a `ColumnHelp`.
- A path is hostile text: `components/CoChangedPath.tsx`, and `revealHidden` in the names of buttons and lists.

## The page

- A view is the two filters it sets, `dependency` and `setAside` (`utils/coChanges.ts`); the path filter is none of its
  business. The list starts with "Hidden links": nothing found, and nothing that sets the pair aside.
- The column "Set aside" is there only where the list may hold such pairs.
- `components/CoChangesLeftOut.tsx` has a sentence for every filter that leaves something out, as the element list has.

## The element panel

- "Changes together with" stands in the "Measures" tab, for a file of the repository only. It comes from the history, so
  a file of a revision without measures has it too.
- It leaves out what is set aside, says so and offers the rest. It does not filter by `dependency`.

## The commits of a pair

`components/CommitList.tsx` is the one list of commits, of an element and of a pair; `components/CommitsToggle.tsx` is
the button that opens it where items are stacked. In the table the list takes a row of its own. No author is shown.
