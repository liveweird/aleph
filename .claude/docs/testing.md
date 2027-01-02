# Testing

Every test runs in a container through `make`. Put a test on the lowest level that can show the behaviour.

| Level | What it is for | Where | Run |
|---|---|---|---|
| Blood unit | Rules that need no database: parsing, validation, mapping, the route table | `server/**/*_tests.blood` | `make test` |
| Database | SQL, migrations, and rules that depend on stored rows | the same files, tests tagged `db` | `make test-db` |
| Web | The single-page app, and checks on the repository itself (spec, docs, translations) | `web/src` | `make web-gate` |
| Black-box contract | The running stack keeps `openapi/documentation.yaml` over real HTTP | `e2e/contract` | see below |
| Browser journeys | What a person does in a browser, against the running stack | `e2e/tests` | see below |

`make gate` runs the first three levels and the other gates. It does not start the black-box stack.

## Server

- Each source file needs a sibling `<name>_tests.blood`. Blood has no line-coverage tool; this rule and the ban on dead
  code stand in for one.
- A language's extractor is tested on its corpus, `server/pkg/aleph/lang/<language>/testdata/`: source files and the
  streams the parser writes for them (`make corpus` rewrites them, `make check-corpus` compares).
- One test: `make shell-blood`, then `blood test -k 'part of the test name'`.
- A test tagged `db` works in a schema of its own: `persistence.md` "Tests".
- A test of speed takes its limit from `patient_millis` (`statistics_tests.blood`): longer where a fixed piece of work in
  PostgreSQL takes longer than on the machine the limit was set on. When one fails on a slow runner only, look at the
  plan before the limit: the first such failure was a plan that read a range again for every row.
- To interrupt an index job at a known point, `index_tests.blood` puts a layer over the database that stops, breaks or
  changes the repository when a chosen statement runs, or lets a trigger change the job's row.

## Web

Vitest with Testing Library, with coverage floors in `web/vite.config.ts`. The contract checks next to it (Spectral,
type drift, `make check-routes`) compare files; they do not start a server.

## Black-box contract

```sh
make e2e-static      # typecheck e2e/ and test the contract helper; needs no stack
make e2e-up          # build and start the test stack
make test-contract   # run the suite against it
make e2e-down        # remove the stack and its volumes
```

The test stack is Compose project `aleph-e2e` (`e2e/compose.e2e.yaml`). It runs beside the normal one: it publishes no
port, keeps its database in memory, starts the server with `ALEPH_ENV=production` and an administrator password of its
own, and runs the tests inside its network namespace. A second `make test-contract` reuses the data, which is fine
because every test makes its own accounts. After a server change, `make e2e-up` rebuilds and restarts.

`fixtures/repos.sh` fills the volume the test stack's worker reads with Git repositories, some of which the worker must
refuse. `contract/repositories.test.mjs` and the journeys compare what the API lists with what the script made: a change
to the script changes those lists.

The `shared` repository is a small Kotlin code base (`fixtures/shared`) with a known answer beside it
(`fixtures/shared.expected.mjs`): elements, every dependency with its certainty, and the package and module edges. It is
counted by hand from the source and from what Kotlin says, never copied from what Aleph answered, so a change to a file
there changes the data by hand. `contract/shared-answer.test.mjs` holds the API to it; a test there is skipped while
`openapi/pending-operations.json` names an operation it reads.

The `fixtures` service empties and fills that folder each time it runs, and `docker compose start worker` runs it again,
because the worker depends on it. To keep what you changed in the folder, start the stopped worker container itself with
`docker start`.

A location is registered once at a time and the files run side by side, so each folder has one owner:

| Folder | Registered by | Others may |
|---|---|---|
| `plain`, `bare.git`, `group/nested`, `with space` | `repositories.test.mjs` | not touch it |
| `scratch` | `index-jobs.test.mjs`, which changes its jobs and removes it | not touch it |
| `shared` | whoever calls `sharedRepository()` (`support.mjs`) first; it stays registered | read it |
| `habits` | whoever calls `habitsRepository()` first; it stays registered. Its files change together | read it |
| `mixed` | whoever calls `mixedRepository()` first; it stays registered. A Kotlin server and a web app in TypeScript and JavaScript | read it |
| `tables` | whoever calls `tablesRepository()` first; it stays registered. Tables of Exposed and of Jakarta with who reads, writes and relates them; its answer is `fixtures/tables.expected.mjs` | read it |
| `endpoints` | whoever calls `endpointsRepository()` first; it stays registered. Routes of Ktor, several in one function, and one resource of Jakarta REST, with the tables behind them; its answer is `fixtures/endpoints.expected.mjs` | read it |
| `maven` | whoever calls `mavenRepository()` first; it stays registered. The modules of a Maven build, with Java and Kotlin in one package that use each other | read it |
| `empty` | `repositories.spec.ts`; nothing is committed in it, so it never has a revision | not touch it |
| `journey`, `large` | `overview.spec.ts`; `large` has 2,000 files, so that a job of it can be watched and cancelled | not touch it |
| `redrawn` | `graph.spec.ts`, which indexes it again | not touch it |

`sharedRepository()` and `habitsRepository()` wait until the repository has a revision, so a test of anything a revision holds starts there.

### What a run checks

`e2e/contract/conformance.mjs` sends every request and fails the test unless:

- the status is declared for that operation,
- the media type is declared for that status, and a status without `content` has no body,
- the body matches its schema; a schema with `additionalProperties: false` allows nothing else,
- every response header marked `required: true` is there.

After the tests, `run.mjs` fails when a declared (operation, status) pair, except `500`, was never answered that way, and
names the missing ones. A new status in the spec therefore needs a test in the same commit.

An operation listed in `openapi/pending-operations.json` is declared and not served: its pairs are not asked for, and the
run fails if a test exercised one, since a route that does not exist answers `404` too. Whoever serves it takes it off
the list in the same commit, and then every status it declares needs its test; `make check-routes` fails for a served
operation that is still listed.

The schemas do not forbid extra properties, so the tests assert that where it matters, for example that an account is
returned without anything about its password.

### Writing a contract test

- Make your own accounts (`newUser`, `newSession` in `support.mjs`). Other files run at the same time.
- The seed administrator only signs in. Never change it, fail its password or end its session.
- Provoke `401` and `429` with throwaway or unknown accounts, because five failures lock an account.
- Test a `404` with an account that was created and deleted (`deletedUser`): a missing route answers 404 too.

### Rules this level cannot reach

The last active administrator can be neither deleted nor demoted. Only the seed administrator could be the last one, and
the suite never changes it, so the server's database tests cover demotion. Deleting needs no such rule: the caller is an
active administrator and cannot delete themself, so another one always remains.

## Browser journeys

```sh
make e2e-up                                        # build and start the test stack
make test-e2e                                      # every journey
make test-e2e E2E_ARGS="tests/users.spec.ts"       # one spec; E2E_ARGS goes to Playwright
make e2e-down
```

Playwright drives Chromium inside the test stack's network namespace. The HTML report lands in `e2e/playwright-report`,
and a failed test leaves its trace and screenshot in `e2e/test-results/playwright`. `make e2e-static` type-checks the
journeys, checks their scenarios and tests their two helpers, without a stack.

The browsers set the pace, not the server. Measured 2026-12-27 with 24 tests on an 18-core arm64 machine that other work
was loading, so pessimistic: one worker took 122 s from `make` to exit, two 71 s, four 64 s, six 52 s, eight 43 s. The
default is three, which leaves a shared machine and a small CI runner room; `E2E_ARGS="--workers=8"` overrides it. The
two accessibility tests that scan many states are marked slow, which triples their time limit.

### Coverage map

Every spec has a scenario file that says in plain words what each test does and expects. `make e2e-static` fails when a
test title and a `## Scenario:` heading differ, or when a spec has no line here.

- [Signing in, signing out, your own password](../../e2e/scenarios/auth.md)
- [Managing accounts, and what a regular user cannot reach](../../e2e/scenarios/users.md)
- [Adding, renaming and removing repositories](../../e2e/scenarios/repositories.md)
- [What an indexed repository says: numbers, elements, files, a second index](../../e2e/scenarios/overview.md)
- [The page of one element: its address, what it leads to, one that is gone](../../e2e/scenarios/element-page.md)
- [How hard the code is to read: overview, views of the elements, an element's measures](../../e2e/scenarios/measures.md)
- [The code map, what the changes of a file reached, the mark on the graph](../../e2e/scenarios/code-map.md)
- [Files that change together: their page, the commits of a pair, the element panel](../../e2e/scenarios/co-changes.md)
- [The period of history: chosen, kept from page to page, a period with no commit](../../e2e/scenarios/period.md)
- [Dependency graph](../../e2e/scenarios/graph.md)
- [The tables: who reads and writes them, how they relate, the ways to them](../../e2e/scenarios/tables.md)
- [The endpoints: by path and by table, the ways to their tables and to the page](../../e2e/scenarios/endpoints.md)
- [Asking with a query: the mark of a fault, the list, the picture, the examples](../../e2e/scenarios/query.md)
- [English and Polish](../../e2e/scenarios/i18n.md)
- [Command palette](../../e2e/scenarios/command-palette.md)
- [Changelog and what's new](../../e2e/scenarios/changelog.md)
- [Accessibility, light and dark](../../e2e/scenarios/accessibility.md)

### Writing a journey

- Make your own accounts (`newUser` from `helpers.ts`, through the API). Tests run in any order and at the same time.
- A repository folder is registered once at a time, so each has one owner: the table under "Black-box contract".
  `repositories.spec.ts` needs the list of repositories empty and removes every one, so it is a Playwright project of its
  own that starts once every other spec has ended, and is skipped when one of them fails.
  `E2E_ARGS="--project=repositories --no-deps"` runs it alone.
- The seed administrator only reads and creates: use `adminPage`, one sign-in per worker. Never sign it out, change it or
  switch its language.
- No page may log a console error, throw or break its Content Security Policy; `watch.ts` fails the test. When a journey
  provokes an error answer, name it first with `problems.expectFailure(status, path)`.
- Open a second person or device with `newDevice`, so that the watch covers it.
- Wait for what the user would see, never for a time. A dialog is ready once `dialog()` says so.
