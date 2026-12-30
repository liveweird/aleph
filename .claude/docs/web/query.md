# Asking with a query

The language is [query-language.md](../query-language.md); the three operations are in the contract. The element list and
the graph ask with the same query; the list is support, the picture is the answer to look at.

## The applied query

- It stands in the fragment of the address, `#query=<percent-encoded>`, never in `?query=`: a fragment is not sent to the
  server, whose request line a query would not fit. `hooks/useAppliedQuery.ts` reads and writes it; applying and clearing
  are steps Back returns from. A fragment that does not decode, or is over 2,000 UTF-16 units, is no query.
- Beside it, the address says `external=on` while libraries are shown ([own-and-external](own-and-external.md)).
- `setSearchParams` drops the fragment. An effect that rebuilds the parameters has to navigate with the hash it read, as
  `useViewFromAddress` of the element list and `useGraphScope` of the graph do.
- The text being written is stored on the device for each repository (`useQueryDraft`); a query that comes with the
  address is put into it. Running a blank text clears.

## The bar

`components/QueryBar.tsx`: the editor, Run (also Mod+Enter), Clear, the examples, the findings, and a link that asks the
same query on the other page. On both pages it is in the section "Query" (`components/QueryToggle.tsx`,
`components/QueryPanel.tsx`), closed until asked for and open where a query is applied. The page holds its state
(`hooks/useQuerySection.ts`), so it stays when what is under it changes. Run and Clear send the focus to the editor, by a
request that the editor present once the address has followed takes; none is left pending.

- **CodeMirror is loaded only with `components/QueryEditor.tsx`**, which is lazy. Nothing outside it, `utils/queryLanguage.ts`
  and `utils/queryCompletion.ts` imports a value from `@codemirror/*` or `@lezer/*`; a type is free.
- Tab is not bound, so it leaves the editor. The words are coloured by `--aleph-code-*` of `themeVariables.ts`, checked
  for contrast in both schemes.
- The text is checked 300 ms after the last key (`hooks/useQueryCheck.ts`), one cache entry for each text, so an older
  answer cannot overwrite a newer one.
- **A finding is worded from `locales/*/query.json` by its `code` and `feature`** (`utils/queryFindings.ts`); the server's
  `message` and a problem's `detail` are never shown. `subject` and `suggestion` are the caller's text: `CodeText` in the
  list, `revealHidden` in the editor's tooltip.
- What the editor offers comes from the plugins' kinds and from the words of `utils/queryLanguage.ts`. The contract has no
  list of the labels, edge types or properties, so `test/queryWords.test.js` holds them, and the caps, to the document.
- The examples are data (`utils/queryExamples.ts`); the journey sends each to the running server's check. An example with
  a `part` to fill in is chosen with that part selected in the editor, so typing replaces it.

## What both pages do

- `hooks/useQueryAnswer.ts` asks. **Each request takes of the user's query time** (`security.md`), and a revision does
  not change: nothing is asked again on focus, on reconnect or by a retry. Running the same text again asks anew only
  where it was refused or failed. The request carries no abort signal of the query cache's, since one that is cut off is
  charged in full.
- An answer that nothing shows is kept for an hour (`ANSWER_KEPT_MS`), so Back costs nothing; a sign-in change clears it.
- Test code and libraries are off at first and send `test=false` and `external=false`. The two pages store the switch of
  test code under the same key, and that of libraries is the one of every page
  ([own-and-external](own-and-external.md)), so both show the same elements. How many of the answer they leave out is
  said.
- "The query found N elements." comes from the answer's total. It stands in a region that is there before the answer, so
  it is announced; an empty answer is announced by the same region (`components/AnswerStatus.tsx`).
- **A query that is wrong in itself shows its explanation and nothing else.** Any other refusal or failure (too broad, too
  slow, query time used up, network, server) keeps what can change the request, in its place, so that the focus stays:
  the switches, headers and pager of the list, the filters and mark of the graph. The answer before the change stays,
  dimmed, under the explanation; where there was none, no empty table row or canvas stands for one. Refusals are told
  apart by the problem's `type` (`utils/queryRefusal.ts`).
- While query time is used up, Run is disabled for the `Retry-After` seconds (`ApiError.retryAfter`,
  `hooks/useBudgetWait.ts`), whatever query is applied by then.
- `hooks/useQueryNotes.ts`: where `absence` is true and the answer shows something, that none found is not proof that
  there is none; where the revision lacks a measure of `measures`, that the query can find nothing by it.

## The list with a query

`components/QueryElements.tsx` takes the place of the views, what was left out and the filters. The table is
`components/ElementTable.tsx`, which the list without a query uses too, with the same stored sort and page size.

- Where the switches leave nothing and hide something, the list offers to show it.
- A change that returns to the first page (a sort, a switch) sets the page in the same step, so one request is made.

## The graph with a query

`components/QueryGraphView.tsx`, chosen by `pages/RepositoryGraph.tsx` where a query is applied: see "The picture of a
query" in [graph.md](graph.md).
