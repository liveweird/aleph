# The `aleph-syntax` stream and the parser tool

A parser tool reads source files and writes their concrete syntax trees to standard output. It says what is in the text
and nothing about what it means: elements, dependencies and metrics are decided in Blood. There is one tool per language;
today it is `parse-kotlin`, built from `tools/aleph-syntax/` around tree-sitter and the pinned Kotlin grammar.

The golden streams in `tools/aleph-syntax/tests/golden/` are examples: `header.syntax` followed by any one other file
there is a whole stream.

## Running the tool

```
parse-kotlin (--files-from LIST | --file PATH) [--max-bytes N] [--max-nodes N] [--max-depth N] [--timeout-ms N]
             [--max-memory BYTES]
parse-kotlin --version
```

- `LIST` holds one file per line, `<id> TAB <path>`; the id is a number that fits 64 bits, unsigned. At most 100,000
  lines and 16 MiB. `--file` is one file with id 1.
- The list and then every file are read into memory before the first one is parsed; after that the tool needs no file,
  and it gives up the right to open one: [The sandbox](#the-sandbox). A path must name a regular file: a symbolic link,
  a directory, a pipe or a device is `unreadable`.
- Only exit 0 with a `Z` line is a complete stream. [Running a batch](#running-a-batch) has what every other end means.
- Messages go to standard error and name no path. **A path never appears in the stream.**

| Limit, per file | Argument | Default | Accepted |
|---|---|---|---|
| Size | `--max-bytes` | 1,048,576 | 1 to 268,435,456 |
| Nodes | `--max-nodes` | 2,000,000 | 1 to 1,000,000,000 |
| Depth, the root being 0 | `--max-depth` | 2,000 | 1 to 1,000,000 |
| Time to parse and measure | `--timeout-ms` | 10,000 | 1 to 3,600,000 |

`--max-memory` is for the run, not for a file: the address space the process may map for parsing, on top of the bytes
of the files it holds. The default is 536,870,912 (512 MiB); it accepts 1 to 68,719,476,736. A file of 1 MiB of
ordinary code needs about 100 MiB at most and one flat list of numbers 182 MiB.

The Blood side owns the policy and passes the limits it wants.

## Lines

Every line ends with a newline, and columns are separated by one tab.

```
H  aleph-syntax  1  <language>  <tool version>
S  <symbol id>  <named 0|1>  <name>                  one per grammar symbol
D  <field id>  <name>                                one per grammar field
R                                                    the header ends
F  <file id>  <bytes>                                written and flushed before parsing starts
N  <depth>  <symbol id>  <field id or 0>  <start byte>  <end byte>  <flags>
E  <file id>  <status>  <nodes>  <errors>
Z  <files>                                           the normal end
```

`F`, its `N` lines and `E` repeat for each file, in the order of the list.

### Symbols and fields

- A name is written with backslash, tab, newline and carriage return escaped as `\\`, `\t`, `\n` and `\r`.
- **A name and its `named` flag do not identify one symbol.** A grammar has several ids for some pairs (Kotlin's has
  `call_expression` three times). A reader that looks a name up takes every id with that name and flag.
- Symbol 65535 is `ERROR`, the node tree-sitter makes around text it cannot fit.
- A field id of 0 means the node is in no field of its parent.

### Nodes

- Every node of the concrete tree, in document order (a node before its children), anonymous tokens and comments
  included. The first is the root at depth 0; each next one is at most one level deeper than the one before.
- Offsets are bytes of the file as it is, a byte-order mark and carriage returns included; the end is exclusive. The
  root may start after leading blank space or a byte-order mark. There is no text and no line number: the reader holds
  the bytes and derives both.
- Flags are a sum: 1 an error node, 2 a missing node (the parser assumed it; it is empty), 4 an extra node, such as a
  comment.

### Status

| Status | Meaning | Nodes |
|---|---|---|
| `ok` | parsed | all |
| `errors` | parsed, with text the grammar cannot account for | all, and valid |
| `too_large` | over `--max-bytes` | none |
| `timeout` | over `--timeout-ms` | none |
| `too_deep` | over `--max-depth` | none |
| `too_many_nodes` | over `--max-nodes` | none |
| `unreadable` | the path is not a readable regular file | none |

`<nodes>` is the number of `N` lines. `<errors>` is how many of them have flag 1 or 2; it can be 0 with status `errors`,
when the missing token is one the grammar hides. `<bytes>` is the file's size, and 0 when it is `unreadable`.

## What a reader checks

The stream comes from a program that reads hostile text, so the reader trusts none of it. `tests/validate.awk` is the
whole check in executable form.

- Refuse an `N` line over 128 bytes, and check `start <= end <= bytes` with recoverable slicing before cutting text.
- A stream without `Z` is incomplete. After a crash or a kill, the last `F` without an `E` names the file that was being
  parsed. Its last line may be cut off in the middle.
- Every earlier `E` line is complete, so those files do not have to be parsed again.
- An `F` line names the next file of the list and an `E` line the file of the last `F`. Anything else is a broken run.

## Running a batch

What the worker does:

- **Scratch names.** It writes each file into a private directory of its own under a name it makes, such as the id, and
  lists those paths. A repository's own path never reaches the list: it may hold a tab or a newline, or be a link.
- **One repository per batch.** A parser that a file has taken over can read the other files of its run.
- **An empty environment**, so that the run holds no secret of the worker's and the loader takes no setting from it.
- **Pipes, both capped.** It reads standard output and standard error through pipes and stops at a size it chooses. It
  never redirects them to a file. Standard error is untrusted text, like the rest.
- **A time limit on the whole process**, after which it kills it. Make it generous, for example a minute plus a second
  for each MiB of the batch: Toadie's 643 files take about a second.
- **A limit on the size of a batch**, since all of its files are held at once, and room in the container for that and
  `--max-memory`.

| The run ends with | It means | The batch |
|---|---|---|
| Exit 0 and a `Z` line | Complete | Done |
| Exit 2 | The arguments or the list are wrong, or the files did not fit in memory. Nothing is written | The job's fault: fail it, or try smaller batches. No file is skipped |
| Exit 3 | A step of the sandbox cannot be taken. Nothing more is parsed | Fail the job. No retry and no file skipped: every file would end the same way |
| `SIGABRT` (134) | Out of the memory of `--max-memory`, or a fault the program noticed in itself | The open file crashed |
| `SIGSEGV`, `SIGBUS`, `SIGFPE`, `SIGILL` | A fault in the parser | The open file crashed |
| `SIGXCPU`, or `SIGKILL` | The open file used over `--timeout-ms` plus 5 s of processor time, the batch ran out of its own time, or the system took the process for memory | The open file crashed |
| `SIGSYS` (159) | The sandbox stopped a call the parser does not make: a file has taken the parser over, or the program no longer fits its C library | The open file crashed, and it is recorded as such. A second one in a job fails the job |
| Anything else, exit 1 included | The tool could not go on, for example because nobody reads its output | With an open file, it crashed. Without one, fail the job |

**The open file crashed** means: parse that one file again alone. If it fails again, record it as failed with the reason,
and run the files after it as a new batch. A file can be named for what was not its doing, such as the batch's time.

## The sandbox

Tree-sitter is C code that reads text somebody hostile may have written. Before it sees the first byte of it, and after
the last file has been read, the tool gives up what it does not need. A step that fails ends the run with exit 3, and no
switch leaves it out.

| Step | What is left |
|---|---|
| `close_range` | Standard input, output and error. Whatever else the starting process left open is closed |
| Signals | `SIGXCPU` at its default and nothing blocked, whatever the starting process had set |
| `PR_SET_DUMPABLE` 0, `RLIMIT_CORE` 0 | No core file and no debugger: the memory holds somebody's source code |
| `RLIMIT_NPROC` 0 | No new process |
| `RLIMIT_AS` | `--max-memory` and the files held |
| `RLIMIT_CPU` | For each file `--timeout-ms` plus 5 s, renewed before it; the run as a whole has the sum plus 30 s. It backs up the soft time limit |
| `PR_SET_NO_NEW_PRIVS` and a seccomp filter | The system calls below. Any other ends the process at once with `SIGSYS` |

The filter lists what is allowed:

- `write` to standard output and standard error, `writev` to standard error;
- `mmap` of private, anonymous memory that is not executable, `brk`, `mremap`, `munmap`;
- `clock_gettime`, and `prlimit64` for the process's own `RLIMIT_CPU`;
- `getpid`, `gettid`, `rt_sigaction`, `rt_sigprocmask`, `tgkill` of itself: what `abort()` does;
- `exit`, `exit_group`.

A call made for another architecture, x32 and the 32-bit `int $0x80` included, ends the process too. It is killed rather
than refused so that a parser somebody has taken over has nothing to probe with. Landlock is not used: it restricts which
paths and ports may be opened, and the filter leaves no call that takes a path or makes a socket. The filter installs
under Docker's default seccomp profile with every capability dropped. Under an emulator it cannot: nothing is parsed, and
the run ends with exit 3 or is killed by the emulator.

The list is what one C library needs. `__assert_fail` is replaced, because the library's own opens a file, and the image
build parses a file with the shipped binary, so an update of the library that needs another call fails the build.

The sanitizer build, which never ships, has no memory limit and may call `madvise`.

### What the sandbox does not cover

- **What the parser says.** A parser that has been taken over writes what it likes: wrong trees for this file and for
  every later file of the run, and text of any length on both outputs. It holds the other files of the run and can
  encode them into what it writes. Only the reader's checks stand between that and the index, and they check form, not
  truth.
- **The work before the filter.** The arguments and the list are read and every file is opened without it. A link in a
  directory above a file is followed.
- **The kernel.** A fault in one of the allowed calls, or in the processor, is not stopped by a filter.
- **What the limits allow.** A hostile file can use its memory and processor time to the full, in every batch it is in.
- **The process that starts it.** The limits are of this process only; the worker bounds what it reads and how long it
  waits, as above.

## What the limits do not cover

- **The time limit is soft.** It is checked between parse actions and whenever the lexer asks for more text, never by a
  signal. One step inside tree-sitter can still take seconds: the worst measured was 3.4 s over a 500 ms limit, on a
  1 MiB file built to be hostile. The limit on processor time and the caller's own time limit are behind it.
- **A file that needs more memory than the run has is not a status.** The tool aborts, as above. A hostile file of 1 MiB
  can ask for 1.5 GiB.
- All files of a list are held at once, so the caller bounds the size of a batch.

## Versions

- Any change to the letters, the columns or their meaning raises the integer in the `H` line. A reader refuses a version
  it does not know.
- The tool version is `<tools/aleph-syntax/VERSION>+tree-sitter.<release>+kotlin.<commit>`. Raise `VERSION` when our own
  code changes what a stream says; the other two follow `sources.pins`. The same input and tool version give the same
  stream.

## Building and testing

The `parser-build` stage of `Dockerfile` fetches the sources and compiles them; only files listed in
`tools/aleph-syntax/sources.sha256` reach the compiler, and each must match its hash. The build needs GitHub.

```sh
make test-parser    # golden streams, limits, hostile input, also under ASan and UBSan; then the sandbox
make corpus         # rewrite the golden streams after a deliberate change; review the diff
make check-corpus   # fail when they differ from what the parser writes
```

`make test-parser` runs as the worker's container does: no capability, no new privileges, a read-only file system and
uid 10001. The sandbox tests (`tests/sandbox.sh`) try each forbidden thing in a probe linked with the parser's own
sandbox code, look at the running parser from outside, and make each step fail. They run a second time against a build
with no sandbox, where every check must fail. Looking for leaks needs `ptrace`, so it runs without the sandbox too.

A new corpus file is a `.kt` file in `tools/aleph-syntax/tests/corpus/`, written for this repository; `make corpus` adds
its golden stream.

### Changing the pins

1. Change the commit, and for tree-sitter the release, in `tools/aleph-syntax/sources.pins`. tree-sitter must accept the
   grammar's ABI version (`LANGUAGE_VERSION` in the grammar's `parser.c`).
2. In checkouts at those commits, write the new hashes into `sources.sha256`. A file the compiler now needs and the list
   lacks fails the build; add it. Check the licence files and `THIRD-PARTY-NOTICES.md`.
3. `make test-parser`, then `make corpus` and read the diff: a symbol that changed name or a tree that changed shape
   matters to the Blood plugins.
4. Parse real code again: every `.kt` file of Toadie, Flow and Lettuce had status `ok` at the current pins.

Neither Dependabot nor `make image-check` sees these sources, so a fix upstream arrives only when the pins move.

## Another language

Add a binding like `kotlin.c` (program name, language name, grammar), its grammar to `sources.pins` and
`sources.sha256`, and its objects to `build.sh`. The rest of the tool does not know the language.
