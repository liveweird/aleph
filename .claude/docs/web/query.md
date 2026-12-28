# Asking with a query

The language is [query-language.md](../query-language.md); the two operations are in the contract. The element list asks
with a query today; the graph does not yet.

## The applied query

- It stands in the fragment of the address, `#query=<percent-encoded>`, never in `?query=`: a fragment is not sent to the
  server, whose request line a query would not fit. `hooks/useAppliedQuery.ts` reads and writes it; applying and clearing
  are steps Back returns from. A fragment that does not decode, or is over 2,000 UTF-16 units, is no query.
- `setSearchParams` drops the fragment. An effect that rebuilds the parameters has to navigate with the hash it read, as
  `useViewFromAddress` of the element list does.
- The text being written is stored on the device for each repository (`useQueryDraft`); a query that comes with the
  address is put into it. Running a blank text clears.

## The bar

`components/QueryBar.tsx`: the editor, Run (also Mod+Enter), Clear, the examples and the findings. On the element list it
is in the section "Query" (`components/QuerySection.tsx`), closed until asked for and open where a query is applied.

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
- The examples are data (`utils/queryExamples.ts`) that a test against a running server can read.

## The list with a query

`components/QueryElements.tsx` takes the place of the views, what was left out and the filters. The table is
`components/ElementTable.tsx`, which the list without a query uses too, with the same stored sort and page size.

- Two switches, test code and libraries, are off at first and send `test=false` and `external=false`. Each says how many
  of the answer it leaves out. Where nothing is left and something is hidden, the list offers to show it.
- **Each request takes of the user's query time** (`security.md`), and a revision does not change: an answer is kept, and
  nothing is asked again on focus, on reconnect or by a retry. Running the same text again asks anew only where it was
  refused or failed. The request carries no abort signal of the query cache's, since one that is cut off is charged in full.
- A change that returns to the first page (a sort, a switch) sets the page in the same step, so one request is made.
- A refusal is worded by the problem's `type` (`utils/queryRefusal.ts`). While query time is used up, Run is disabled for
  the `Retry-After` seconds (`ApiError.retryAfter`, `hooks/useBudgetWait.ts`), whatever query is applied by then.
- `components/QueryNotices.tsx`: where `absence` is true and the answer shows something, that none found is not proof that
  there is none; where the revision lacks a measure of `measures`, that the query can find nothing by it.
