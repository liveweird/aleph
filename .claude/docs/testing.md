# Testing

Every test runs in a container through `make`. Put a test on the lowest level that can show the behaviour.

| Level | What it is for | Where | Run |
|---|---|---|---|
| Blood unit | Rules that need no database: parsing, validation, mapping, the route table | `server/**/*_tests.blood` | `make test` |
| Database | SQL, migrations, and rules that depend on stored rows | the same files, tests tagged `db` | `make test-db` |
| Web | The single-page app, and checks on the repository itself (spec, docs, translations) | `web/src` | `make web-gate` |
| Black-box contract | The running stack keeps `openapi/documentation.yaml` over real HTTP | `e2e/contract` | see below |
| Browser journeys | What a person does in a browser | not written yet | none |

`make gate` runs the first three levels and the other gates. It does not start the black-box stack.

## Server

- Each source file needs a sibling `<name>_tests.blood`. Blood has no line-coverage tool; this rule and the ban on dead
  code stand in for one.
- One test: `make shell-blood`, then `blood test -k 'part of the test name'`.
- A test tagged `db` works in a schema of its own: `persistence.md` "Tests".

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

### What a run checks

`e2e/contract/conformance.mjs` sends every request and fails the test unless:

- the status is declared for that operation,
- the media type is declared for that status, and a status without `content` has no body,
- the body matches its schema; a schema with `additionalProperties: false` allows nothing else,
- every response header marked `required: true` is there.

After the tests, `run.mjs` fails when a declared (operation, status) pair, except `500`, was never answered that way, and
names the missing ones. A new status in the spec therefore needs a test in the same commit.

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
