# Frontend (`web/`)

Vite + React 19 + TypeScript SPA with Mantine, ported from Toadie. Today it has sign-in, the authenticated shell, an
empty Home page, the changelog and the not-found page. Port, don't reinvent: when a page needs something Toadie already
has, copy it with its tests and trim it.

## Running it

Node runs only in containers. From the repository root:

- `make web-gate`: every web and contract gate. `make gen-api` regenerates `src/api/schema.ts`.
- Anything else: `docker compose -f docker-compose.tools.yaml run --rm -T node sh -c '<command>'`.
- After a dependency change, update `package-lock.json` in that container with `npm install`. Keep every `@mantine/*`
  package on one version.

The dev server listens on port **5184** and proxies `/api` to `http://127.0.0.1:8098`. A production build is static
files in `dist/`, served by the API from the same origin.

No `make` target runs the dev server yet. In a container on its own network, `127.0.0.1:8098` is that container, so the
proxy reaches the API only from inside the API's network namespace.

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
- The navigation model is `utils/navigation.ts`, shared by the sidebar and the command palette. `NAV_SECTIONS` are
  always-open captioned groups; `ACCOUNT_NAV` leaves appear in the header menu and the palette, never in the sidebar.
  A leaf is added together with its page, never before it.
- Every page is a `Stack gap="md"` that starts with `components/PageHeader.tsx`: its title is the `order={2}` heading
  tests locate, and its `actions` are the one place for the page's primary button. No `Container`, no wrapping `Paper`.
  Width caps are left-aligned and come from `utils/layout.ts`.
- The one spinner is `components/LoadingBlock.tsx`; the one empty state is `components/EmptyState.tsx`.
- A page says plainly what it cannot do yet. No sample data and no button that does nothing.
- The version stamp (`components/VersionStamp.tsx`) is at the bottom of the sidebar and under the sign-in card. The
  commit and time come from `GIT_SHA` and `GIT_COMMIT_TIME`, else from git, else read `unknown`.

## API layer (`src/api/`)

The contract is `openapi/documentation.yaml`; request and response types come from the generated `schema.ts`, never
hand-written.

- `http.ts` is the transport: `authedFetch`, `jsonRequest` and `voidRequest`, `ApiError` (read RFC 7807 fields through
  `type`, `detail` and `instance`), and `shouldRetryQuery`. Every `fetch` carries `timeoutSignal()`; a caller's own
  signal is composed with it, not swapped for it.
- `session.ts` owns the stored sign-in; `auth.ts` is login and logout; one module per resource (`users.ts`).
- The error text shown to a person comes from `utils/saveError.ts` and the locale files, never from `error.message`.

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
  buttons, the active navigation item and focus, and nothing else.
- In the dark scheme accent text, links, the active marker and focus rings use **shade 3**, through
  `--aleph-accent-ink`: shade 4 has only 4.3:1 on raised surfaces. `theme.test.ts` pins the tuple and the contrast.
- Use `light-dark()` for surfaces, not `[data-mantine-color-scheme]` selectors. Never `color="blue"`.
- Close buttons of dialogs, drawers, toasts and alerts are named by the theme; never pass a name at a call site.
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
- `test/docs.test.js` keeps the project documentation's size, line length, links and section pointers in order.
