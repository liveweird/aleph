# Working with Blood

Blood is pre-alpha, and its releases break compatibility. Aleph pins **0.0.28**. Of the facts below,
measured on linux/arm64, these were tried again with it: traps, `with_timeout`, `--frozen`, the exit code of `blood test`,
what a layer's `let` can do, functions in struct fields, and names shared by tests and functions. The others are from
0.0.23. Tests of ours pin what matters of them for safety: links and odd names in `candidates_tests.blood`, the
subprocess in `parser_tests.blood`.

## Toolchain

- The `toolchain` stage of `Dockerfile` holds the compiler, installed by `docker/blood/install.sh`. That file is the
  upstream installer (`tools/install/install.sh` at the tag of the release), unmodified (SHA-256 `29e42b571c5a519500dd65a94a285d20ade25f9a953f78c935f139309b526251`). It
  verifies the downloaded archive before extracting it.
- The compiler cache lives on the `blood-cache` volume (`BLOOD_CACHE_DIR`). It cannot live in an image layer: renames
  there fail with errno 18.
- `blood build -o` writes straight to the bind-mounted `build/`, and the files belong to the host user.
- `--frozen` (locked and offline) fails on a fresh clone, because the packages are not cached. Run
  `blood pkg fetch` first.
- `blood test` exits 2 when no test matches its filter.
- There is no formatter and no line-coverage tool. The substitutes are `scripts/check-test-siblings.sh` and the
  zero-dead-code rule in `scripts/lint.sh`.

## Upgrading

1. Read every release note in between, and the `UPGRADE.md` attached to each release.
2. Work in a worktree with a toolchain image and a cache of its own: the image `aleph-toolchain` serves every checkout.
3. Change the version in `Dockerfile`, take the new installer and update its hash above, then run `make toolchain`.
4. In `make shell-blood`, with `BLOOD_TOOLCHAIN=local`: `blood pkg update`, then `blood rewrite --to <new> --from <old>`.
   Without `--apply` it only lists what each release changed and where Aleph uses it.
5. Set the version in `server/workspace.blood`, and repair what `blood check` refuses. Then `make lock gate`.
6. Index the test projects with both versions: the same rows, the history included, in no more time or memory. Sign in
   with an account that the old version made.
7. Try the facts on this page again.

Some changes no tool reports, so look for them by hand: the release notes call them "silent".

## House rules

- `sql.pg` and `http`'s client ask for a `tls.Tls`, and `sql.pg` for a `crypto.Crypto` too. The database gets both from
  `aleph.store.PgSecurity`, the one place that chooses them. What only talks in plain text gets `tls.Disabled`, which
  refuses TLS instead of trying it.
- A runtime trap (index out of bounds, integer overflow, division by zero, a cut UTF-8 character) exits the process with
  code 101 and skips `defer`. For any value that comes from outside, use the recoverable form: `get`, `get_view`,
  `checked_add`, `parse_*`.
- `Map` and `Set` are not safe against hostile keys. Use `std.SecureMap` for keys that come from outside.
- Declare `caps` in every `package.blood`. A package without it may use everything.
- `workspace.blood` takes one `Grant` per target package.
- The HTTP server runs one request at a time per process. `AlephApp` ends a request after 4 seconds, so slow work
  belongs in the worker.
- `with_timeout` cannot end a loop that never waits. It cancels, and only a wait notices: 600 ms of arithmetic under a
  100 ms limit runs its 600 ms, and only then does the caller get `std.tasks.Timeout`, the result thrown away (tried
  on 0.0.28). So the 4 s of a request do not bound work in memory, and nobody else is answered meanwhile. Work whose
  size the data decides counts what it does and gives up past a fixed number (`MAX_MAPPING_WORK` in
  `aleph-api/queries/edges.blood`).
- A layer goes in `provide { ... }` only in `main` or a test. Every other function names the services it `needs`.
- Look an API up before using it: `blood show --sig NAME` in `make shell-blood`.
- `blood lint --dead` also reports what only tests use, in library packages too. A function lands with its first caller.
- A layer's operations cannot change a plain `let` of the layer. Keep changing state in a `std.sync.Mutex`.
- A `let` in a layer body cannot pass a nested call or a field of a layer parameter to a call (`check` says
  `unsupported construct: layer_step`). Build the value in a function that takes the whole parameter.
- When two error types are left, a last `catch` arm `e => ..` can only raise `e` again, and no arm names a whole enum
  type. Where an enum with many variants arises, turn it into a struct of your own with a `_` arm (`new_password_hash`).

- A struct field can hold a function only as `fn(T) -> R`: it captures nothing and declares neither `fails` nor `needs`.
  Return a `Result` instead. Call it through a local variable, not as `x.run(..)`.
- Test files of one package share their helpers. Test names and functions share one namespace, so they cannot be equal.
- A test may read files with `test_caps: [.Fs]` and `std.sys.SystemFs`. Its working directory is where `blood test` was
  started, which for `make` is the workspace root.
- `Fs.stat` and `Fs.list` do not follow links, but only for the last part of a path. For a nested path, also resolve it
  and check that the result is under the root. `Fs.resolve` succeeds on a dangling link.
- `Fs.list` leaves out names that are not UTF-8.
- An `IoChild` must be consumed on every path, so no `?` while it is alive: catch the error, end the child, then
  return. End one that may still be writing with `abort`, not `close`: `close` first reads both pipes dry, and a child
  that writes without end holds it for ever. A struct that holds one is `linear`.

## Verified building blocks

| Need | Use | Watch out for |
|---|---|---|
| Git history | `pkg/git` | Matches real Git on commits and changed files. No rename detection, no clone. |
| HTTP and PostgreSQL 18 | `pkg/http`, `pkg/pg` | Works with SCRAM. The first build takes 45 to 105 s, later ones about 4 s. |
| Running a tool on hostile input | `std.sys.spawn_io`, `stderr: .Null` | Read in slices with `read_stdout_within`, which appends, to work between them; keep a deadline of your own. With `stderr: .Capture`, reading one pipe collects the other in memory, up to 128 MiB. `env = .None` hands on every secret: give `.Some([..])`. A child that closed its output may still run, so wait in slices too. A crash shows up as a signal with an incomplete stream. See `apps/aleph-worker/parser.blood`. |
| Kotlin syntax | `fwcd/tree-sitter-kotlin` | Parses all of Toadie without errors. The `tree-sitter-grammars` version fails on 11 files. |
| Loading many rows | `sql.insert_many` | 250,000 rows of seven columns in about 3 s. `pg.Conn.copy_in` is three to seven times faster. Single inserts without a transaction take minutes. |
| Large maps | `std.SecureMap` | About 150 bytes per entry with a 44-byte key. Give the size up front. |
