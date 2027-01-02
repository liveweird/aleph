# Frontend (`web/`)

Vite + React 19 + TypeScript SPA with Mantine, ported from Toadie. Today it has sign-in, the authenticated shell, the
repository pages (list, overview with index jobs and measures, elements with a query, co-changes, files, the element
panel), user administration, password change, an empty Home page, the changelog and the not-found page. Port, don't
reinvent: when a page needs something Toadie already has, copy it with its tests and trim it.

Sign-in, roles and the account rules as the user meets them:
[sign-in and accounts](../.claude/docs/web/sign-in-and-accounts.md).
The graph page and the canvas under it: [the dependency graph](../.claude/docs/web/graph.md).
Files in groups by how they use each other, on the graph page: [file-groups](../.claude/docs/web/file-groups.md).
The measures of the overview, the element list and the element panel: [measures](../.claude/docs/web/measures.md).
The code map and the picture of what the changes of a file reached: [code-map](../.claude/docs/web/code-map.md).
Files that keep changing together, on their page and in the element panel: [co-changes](../.claude/docs/web/co-changes.md).
Asking the element list and the graph with a query, and the editor: [query](../.claude/docs/web/query.md).
Links from file paths, places and commit ids to the source control: [source-links](../.claude/docs/web/source-links.md).
The page of one element and its lasting address: [element-page](../.claude/docs/web/element-page.md).
The tables of a repository, who uses them and how they relate: [tables](../.claude/docs/web/tables.md).
The endpoints of a repository and the tables each can lead to: [endpoints-page](../.claude/docs/web/endpoints-page.md).
Our own code and libraries, and the one switch between them: [own-and-external](../.claude/docs/web/own-and-external.md).

## Running it

Node runs only in containers. From the repository root:

- `make web-gate`: every web and contract gate. `make gen-api` regenerates `src/api/schema.ts`.
- `make dev-web`: Vite with hot reload, next to a running stack (`make up`).
- Anything else: `docker compose -f docker-compose.tools.yaml run --rm -T node sh -c '<command>'`.
- After a dependency change, update `package-lock.json` in that container with `npm install`. Keep every `@mantine/*`
  package on one version.

The dev server listens on port **5184** and proxies `/api` to `http://127.0.0.1:8098`, which it reaches because
`make dev-web` runs it inside the stack's network namespace. A production build is static files in `dist/`, served by the
API from the same origin.

## Gates

- `npm run build` type-checks (`tsc -b`) and bundles.
- `npm run lint` has zero findings. Rule tuning lives in `eslint.config.js` only, one commented override per deliberate
  idiom; an inline `eslint-disable` needs a justifying comment.
- `npm run knip` finds unused files, exports and dependencies. Delete what it flags instead of ignoring it.
- `npm run test:coverage` has floors in `vite.config.ts`, set just below measured coverage. Raise them as it improves;
  never go below 90 lines / 90 statements / 90 functions / 85 branches.

## Layout

- Flat directories: `pages/`, `components/`, `hooks/`, `utils/`, `api/`, `changelog/`, `locales/{en,pl}/`, `test/`.
  No per-feature folders.
- Default exports for components and pages, named exports for everything else. Relative imports only.
- Pages are lazy (`React.lazy` in `App.tsx`). A new route goes above the `path="*"` catch-all, which stays last.
- The navigation model is `utils/navigation.ts`, shared by the sidebar and the command palette. `sectionsFor(admin)`
  gives the always-open captioned groups a user may see; `ACCOUNT_NAV` leaves appear in the header menu and the palette,
  never in the sidebar. A leaf is added together with its page, never before it.
- An administrator page starts with `if (!isAdmin()) return <Navigate to="/" replace />` and disables its queries for
  anyone else. Hiding is for navigation only: the server authorizes.
- Every page is a `Stack gap="md"` that starts with `components/PageHeader.tsx`: its title is the `order={2}` heading
  tests locate, and its `actions` are the one place for the page's primary button. The page of an element is the one
  exception: its heading names the element. No `Container`, no wrapping `Paper`.
  Width caps are left-aligned and come from `utils/layout.ts`.
- The one spinner is `components/LoadingBlock.tsx`; the one empty state is `components/EmptyState.tsx`.
- A page says plainly what it cannot do yet. No sample data and no button that does nothing.
- Text read from a repository is hostile and is never shown bare: a folder goes through `components/FolderPath.tsx`,
  a place in the code through `components/SourcePlace.tsx`, a name or a signature through `components/CodeText.tsx`,
  and a place that takes text only through `revealHidden`. What they write out is one rule, in `utils/hiddenText.ts`.
- An element or a file that is named and whose id is known is a link: `components/ElementLink.tsx` writes it (a path
  `components/SourcePlace.tsx` with `elementId`), never plain text or a button. `test/names.test.ts` catches
  most of what breaks this; `element-page.md` says what it misses.
- The version stamp (`components/VersionStamp.tsx`) is at the bottom of the sidebar and under the sign-in card. The
  commit and time come from `GIT_SHA` and `GIT_COMMIT_TIME`, else from git, else read `unknown`.

## Pages of one repository

- Each starts with `components/RepositoryFrame.tsx` (name, the links between the pages, an administrator's "Index now",
  loading and 404) and, under it,
  `components/IndexStateNotice.tsx`: never indexed, waiting, running, failed or cancelled, and which commit the results
  come from. Earlier results stay on screen while a new index is made.
- "Not computed" is not zero. A revision made without reading declarations or binding names lacks `elements`,
  `dependencies` or `resolution`: say so, and use `components/CertainCount.tsx` for a count of dependencies. It adds
  exact and container and puts candidates beside them, never in.
- What could not be read or resolved is said beside the numbers it is missing from.
- A job reads the files twice (`phase` `READING`, then `RESOLVING`) and `filesDone` starts again, so progress names the
  step. The words for `errorCode` and `errorDetail` follow the contract's description of each.
- A table that may scroll sideways and holds nothing focusable goes in `components/ScrollRegion.tsx`.
- Ask again only while a job is open: every second while it is new, then every five (`pollWhile` in `api/indexJobs.ts`).
- Element ids are numbered anew by each revision: `hooks/useElementSelection.ts` drops a choice made in an earlier one.
- Libraries are shown or left out by one choice for every page, `hooks/useShownExternal.ts`: see own-and-external.

## List pages (template: `pages/Users.tsx`)

In this order: `PageHeader` with the one create button, `FilterPanel`, the load-failure `Alert`, the table,
`PaginationBar`, then the modals.

- Every table is a `DataTable` with a `label` inside `Table.ScrollContainer`; `DataTable.test.tsx` fails on a bare
  Mantine `Table`. Sortable columns are `SortHeader`, the rest `Table.Th`.
- `usePagedSort(field, filters, { key, sortFields })` owns page, page size and sort, returns to page 1 when a filter or
  the sort changes, and remembers sort and size. Offer only the sort fields the contract lists.
- Filters are `useStoredState` values in a `FilterPanel`; text inputs are `ClearableTextInput`, debounced by 300 ms.
  Every clear button has a `clearLabel` or an `aria-label`.
- The query key starts with the resource (`["users", …]`), keeps the previous page while loading
  (`placeholderData: keepPreviousData`), and every write invalidates that prefix.
- Body states: `TableLoadingRow`, the rows, an `EmptyState` row spanning every column, or nothing under the error.
- Row actions are a `RowActionsMenu` named `common.table.operationsAria`; a delete goes through `useDeleteConfirm` and
  `ConfirmDeleteModal`. An action the user may never take on a row says why instead of failing.

## Forms (templates: `pages/CreateUser.tsx`, `pages/EditUser.tsx`, `pages/ChangePassword.tsx`)

- `PageHeader` (with `backTo` under a list), then a `Paper withBorder p="xl" maw={FORM_MAX_WIDTH}` holding a
  `form noValidate`. `useForm` with validation in `utils/`, mirroring the contract's limits.
- Fields, then the form-level `Alert`, then a right-aligned group: Cancel (where there is a list) and the submit button
  with `loading`.
- A refusal that one field caused goes on that field (`form.setFieldError`); anything else goes in the `Alert`, worded
  by `saveErrorMessage`.
- A successful edit shows `showSuccessToast` with fixed text (never a name or an entered value) and returns to the list.
- An edit page loads through `EditPageLoadState` and fills the form once, when the data arrives.
- A password field also gets `aria-invalid` (Mantine does not set it).
- A name of a user or a repository is checked and trimmed by `utils/name.ts`, which agrees with the server's rule.

## API layer (`src/api/`)

The contract is `openapi/documentation.yaml`; request and response types come from the generated `schema.ts`, never
hand-written.

- `http.ts` is the transport: `authedFetch`, `jsonRequest` and `voidRequest`, `ApiError` (read RFC 7807 fields through
  `type`, `detail` and `instance`), and `shouldRetryQuery`. Every `fetch` carries `timeoutSignal()`; a caller's own
  signal is composed with it, not swapped for it.
- `session.ts` owns the stored sign-in; `auth.ts` is login and logout; one module per resource (`users.ts`).
- Query strings come from `buildQuery`, which leaves out empty values and repeats the key of a list.
- The error text shown to a person comes from `utils/saveError.ts` and the locale files, never from `error.message`.
- Code decides what went wrong by `status` or the problem's `type`, never by the words of `detail`.

## The session boundary

The token is opaque and server-side. There is no refresh: **a 401 ends the session**, and the app returns to sign-in
with the signed-out banner.

- The sign-in is one `localStorage` record (`aleph.auth.session`: token, `sessionId`, `userId`, `roles`), so a token can
  never be read with another sign-in's identity.
- **Late work never crosses a sign-in boundary.** Capture `sessionBoundary()` before an `await` whose completion would
  change the session or show a secret, and check `ownsCurrentSession(owner)` after it. `sessionId` from the login
  response tells one sign-in from the next; it is not a credential.
- The query cache is cleared at every boundary (`bindQueryCacheToAuthBoundary`), another tab's included.
- Route guards (`RequireAuth`, `RedirectIfAuthed` in `auth.tsx`) are for navigation only; the server authorizes.
- `internalReturnLocation` restores only a root-relative app path after sign-in. Use it for any future return target.

## Internationalization

react-i18next, English (the default and fallback) and Polish. **No hardcoded UI text.**

- One file per area in `src/locales/{en,pl}/`, merged into one namespace, so a key reads `area.key`. A new area also
  needs its import in `i18n.ts`.
- Keys are typed (`i18next.d.ts`): a field holding one is `ParseKeys`, never `string`.
- `locales/parity.test.ts` keeps the languages identical in keys and placeholders; `locales/unusedKeys.test.ts` fails on
  a key no source file names literally. Shared actions and field labels live in `common.*`.
- Polish voice: inclusive slash forms, active and direct, the same meaning as the English.
- The language switcher is in `components/UserMenu.tsx`. The choice is stored on the device (`aleph.lang`) and saved to
  the account; signing in applies the account's language.

## Theming

`theme.ts`, `themeVariables.ts` and `theme.module.css` are the design language. Style there, not per component.

- The accent is the Tyrian purple `aleph` tuple, shade 7 in light and 8 in dark, `autoContrast` on. It marks primary
  buttons, the active navigation item, focus, the graph's selection, a running job and the bars of a chart, and nothing
  else.
- In the dark scheme accent text, links, the active marker and focus rings use **shade 3**, through
  `--aleph-accent-ink`: shade 4 has only 4.3:1 on raised surfaces. `theme.test.ts` pins the tuple and the contrast.
- Mantine's dimmed greys and reds miss 4.5:1. `themeVariables.ts` replaces them once (`DIMMED_INK`, `RED_INK`,
  `RED_FILL`); never pick a grey or red per component. `themeContrast.test.tsx` checks what the components write.
- A `menu` holds only menu items: a setting inside one is a `Menu.RadioGroup` in a named group, never a form control.
- Use `light-dark()` for surfaces, not `[data-mantine-color-scheme]` selectors. Never `color="blue"`.
- Close buttons of dialogs, drawers, toasts and alerts, and the password reveal toggle, are named by the theme; never
  pass a name at a call site. Any other control Mantine names itself gets a translated name.
- The logo files in `public/` are finished artwork; `components/BrandLogo.tsx` picks the variant for the scheme.

## Changelog and versioning

The changelog ships with the build: no API, no database. A release is a new first entry in `changelog/entries.ts`
(`version`, `date`, `en` and `pl` markdown bodies, written by hand) **and** the same version in `changelog/version.ts`;
`entries.test.ts` pins the two together. The red dot on the account menu shows until this device has opened
`/changelog` (`aleph.changelog`).

## Tests

- A test sits beside its file (`Foo.test.tsx`); shared helpers are in `src/test/`.
- `renderWithProviders` (`test/render.tsx`) supplies the providers. A test with its own `MantineProvider` passes
  `env="test"` and `respectReducedMotion: true`, or transitions leave timers behind.
- `mockFetch` (`test/http.ts`) is a method and path route table that throws on an unmatched request. Build responses
  with `test/fixtures.ts`.
- Locate by role and name. A control CSS hides at the test viewport's width is found by its label.
- Page tests start from `test/session.ts` (`signInAsAdmin`, `signInAsUser`). A dialog's footer Close is `footerClose`.
- No React `act(...)` warnings. `setup.ts` unmounts first and then restores English; a file's own `afterEach` that
  changes a store a component listens to calls `cleanup()` before doing so.
- `test/docs.test.js` keeps the project documentation's size, line length, links and section pointers in order.
