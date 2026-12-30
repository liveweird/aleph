# The `aleph-syntax` stream and the parser tool

A parser tool reads source files and writes their concrete syntax trees to standard output. It says what is in the text
and nothing about what it means: elements, dependencies and metrics are decided in Blood. There is one tool per grammar;
they are built from `tools/aleph-syntax/`, around tree-sitter and the pinned grammars except for `.properties`, which
has a reader of our own.

| Tool | `H` language | Reads |
|---|---|---|
| `parse-java` | `java` | Java |
| `parse-kotlin` | `kotlin` | Kotlin |
| `parse-typescript` | `typescript` | TypeScript without JSX, where `<T>x` is a cast and `<T>(x) => x` a function |
| `parse-tsx` | `tsx` | TypeScript with JSX, and JavaScript, whose syntax it covers |
| `parse-properties` | `properties` | The format of `java.util.Properties` |
| `parse-yaml` | `yaml` | YAML 1.2, for the settings files |

A language plugin names the tool of each grammar it reads and may read through several
([plugins.md](plugins.md) "The declaration"). The worker refuses a tool whose `H` language is not that grammar's name.

The golden streams in `tools/aleph-syntax/tests/golden/` are examples: `header.syntax` followed by any one other file
there is a whole stream. Those of the other tools are in `tests/java/`, `tests/typescript/`, `tests/tsx/`,
`tests/properties/` and `tests/yaml/`.

### `parse-properties`

The tree of a file is `file`, a `property` for each setting, and in it a `key`, the `=` or `:` if one is written, and a
`value` if there is one. Comments and blank lines are in no node. A key and a value are as they stand in the file, with
their escapes and the breaks of continued lines. A byte-order mark is passed over, which Java does not do. Every text is
a properties file, so the status is never `errors`.

No tree-sitter grammar is used. The one there is (checked at its commit `55f3787`) takes no continued line in a key or
around the separator, and its recovery from an error, and its reading of `${..}`, can make a part of a value into a
key. What a value is must not depend on that.

Since a node has no text, the stream says where a value stands and never what it says.

### `parse-yaml`

The tree of the grammar [`tree-sitter-yaml`](https://github.com/tree-sitter-grammars/tree-sitter-yaml), written as
every grammar's: kinds and ranges, no text. A block of dashes or of indentation costs about three levels of depth, so
a file nested some 660 blocks deep is `too_deep`. The grammar recovers from errors and can then make a key of a piece
of a broken value, and it takes some YAML that it cannot read for an error around far more than the broken line. The
reader of the settings takes nothing from the first fault on and reads where the keys are from the file itself
([plugins.md](plugins.md) "appsettings"). Measured on hostile files of 1 MiB (2026-12-30): at most 0.64 s and 380 MiB,
but for one line of 500,000 dashes or `? `, which runs out of the 512 MiB after about a second, so the file is recorded
as failed.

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

The stream comes from a program that reads hostile text, so the reader trusts none of it and refuses what breaks one
of these. `tests/validate.awk` is the check of the form in executable form; it knows neither the run's limits nor the
sizes of the files.

- **Form.** The header first; each letter with its columns; symbol and field ids that the header listed; an `F` line
  for the next file of the list and an `E` line for the file of the last `F`; a `Z` line with the right count.
- **Lengths.** A limit on every line: 127 bytes for an `N` line, 4096 for any other.
- **Numbers** are parsed with a check for overflow.
- **Size.** `<bytes>` of an `F` line is the size the caller wrote for that file.
- **Limits.** `--max-nodes` and `--max-depth` are enforced by the reader too, not left to the tool.
- **Shape.** One root at depth 0 and each next node at most one level deeper. `start <= end <= <bytes>`, checked with
  recoverable slicing before text is cut. A child lies inside its parent, and a node starts where the sibling before
  it ends, or later. Honest trees keep this: every file of Toadie, Flow and Lettuce does, and so do damaged copies of
  them with syntax errors.
- **Standard error** is untrusted text like the rest, and is never logged raw.

A stream without `Z` is incomplete. After a crash or a kill, the last `F` without an `E` names the file that was being
parsed; its last line may be cut off in the middle. Every earlier `E` line is complete.

## Running a batch

What the worker does (`apps/aleph-worker/parser.blood`):

- **Scratch names.** It writes each file under a name it makes, its id, into a directory made for the run, and lists
  those paths. A repository's own path never reaches the list: it may hold a tab or a newline, or be a link. The
  directory goes when the run ends; what a killed worker left is removed when a parser is next started, by the next
  index job that reads files.
- **One repository per batch.** A parser that a file has taken over can read the other files of its run.
- **A file of data has a run to itself** (`data_only` plugins: the settings files). Only the names of such a file are
  kept, and a taken-over parser could carry the other files of its run out as numbers in them.
- **Nothing of its environment.** The tool gets `LC_ALL=C.UTF-8` and no other variable, so the run holds no secret of
  the worker's and the loader takes no setting from it.
- **One pipe, capped.** It reads standard output through a pipe and stops at a size it chooses: a MiB for the header,
  4 KiB a file and 128 bytes for each byte of the files. Standard error goes nowhere, because Blood's library collects
  a captured stream while it reads the other one, up to 128 MiB. At a cap it kills the process; it does not close it,
  which would read the pipe dry first.
- **A time limit on the whole process**, after which it kills it: a minute, and a second for each MiB of the batch.
- **A limit on the size of a batch**, in files and in bytes, since all of its files are held at once, and room in the
  container for that and `--max-memory`.
- **A limit on the whole job**, in time and in files that failed.
- **A check on an empty file** before the first batch, and after every file it gives up on. A tool that cannot parse
  an empty file fails the job, and no file is blamed for it.
- **The trees of a run are used only once it has ended**, since its end may condemn them all.

| The run ends | It means | What happens |
|---|---|---|
| Exit 0 and a `Z` line | Complete | Done |
| Exit 3 before the first `F` | A step of the sandbox cannot be taken | Fail the job |
| Any other way before the first `F`, exit 2 and a signal included | No file is at fault; the files may not fit in memory together | Smaller batches. One file by itself that still ends so fails the job |
| `SIGSYS` (159) | The sandbox stopped a call the parser does not make: a file has taken the parser over, and it need not be the open one | Throw away all the run said and parse its files one per process. A file that ends so by itself is recorded as failed. A second batch, or a second such file, fails the job |
| Exit 3 between two files | The tool cannot go on | Fail the job |
| A file reported `unreadable` | The worker wrote it, so the fault is not the file's | Fail the job |
| `SIGABRT` (out of the memory of `--max-memory`, or a fault the program noticed), `SIGSEGV`, `SIGBUS`, `SIGFPE`, `SIGILL`, `SIGXCPU`, `SIGKILL`, exit 1, 2 or 3 with a file open, a malformed stream or one over the cap, the batch's time | The open file crashed | As below |

**The open file crashed** means: parse that one file again alone. If it fails again, record it with the reason,
`TIMEOUT` when time ran out and `PARSER_FAILED` otherwise, and go on with the files after it. A malformed stream is
answered by killing the process. A file can be named for what was not its doing, such as the batch's time: alone it
passes, and costs nothing.

## The sandbox

Tree-sitter, and our reader of `.properties`, are C code that reads text somebody hostile may have written. Before it sees the first byte of it, and after
the last file has been read, the tool gives up what it does not need. A step that fails ends the run with exit 3, and no
switch leaves it out. Core dumps and debuggers are given up first, before any file is read.

| Step | What is left |
|---|---|
| `close_range` | Standard input, output and error. Whatever else the starting process left open is closed |
| Signals | `SIGXCPU` at its default and nothing blocked, whatever the starting process had set |
| `PR_SET_DUMPABLE` 0, `RLIMIT_CORE` 0 | No core file and no debugger: the memory holds somebody's source code |
| `RLIMIT_NPROC` 0 | No new process |
| `RLIMIT_AS` | `--max-memory` and the files held |
| `RLIMIT_CPU` | For each file `--timeout-ms` plus 5 s, renewed before it (soft: `SIGXCPU`); the run as a whole has the sum plus 30 s (hard: `SIGKILL`). It backs up the soft time limit |
| `PR_SET_NO_NEW_PRIVS` and a seccomp filter | The system calls below. Any other ends the process at once with `SIGSYS` |

The filter lists what is allowed:

- `write` to standard output and standard error, `writev` to standard error;
- `mmap` of private, anonymous memory that is not executable, with no other flag; `mremap` with `MREMAP_MAYMOVE` and
  nothing else; `brk`, `munmap`; `madvise` with `MADV_HUGEPAGE` and nothing else, which glibc 2.43 says of its heap on
  arm64;
- `clock_gettime` for `CLOCK_MONOTONIC` and `CLOCK_PROCESS_CPUTIME_ID`, and `prlimit64` for the process's own
  `RLIMIT_CPU`;
- `getpid`, `gettid`, `rt_sigaction`, `rt_sigprocmask`, `tgkill` of itself: what `abort()` does;
- `exit`, `exit_group`.

A call made for another architecture, x32 and the 32-bit `int $0x80` included, ends the process too. It is killed rather
than refused so that a parser somebody has taken over has nothing to probe with. Landlock is not used: it restricts which
paths and ports may be opened, and the filter leaves no call that takes a path or makes a socket. The filter installs
under Docker's default seccomp profile with every capability dropped. Under an emulator it cannot: nothing is parsed, and
the run ends with exit 3 or is killed by the emulator.

The list is what one C library needs. `__assert_fail` is replaced, because the library's own opens a file, and the image
build parses with the shipped binary, so an update of the library that needs another call fails the build: a short text,
a large file with too little memory, and the same file to its end. Only the last one lets the heap grow, and only it
found the call that glibc 2.43 added. It speaks for the architecture that builds. The tests
and the runtime image have the same library, Debian 13's 2.41. The call stays allowed for a later one. The unpatched 2.43
opens a file under `/sys` from inside `malloc`, so another base image needs a look at this again.

What is a letter comes from the locale, and the tables differ: Debian 13's and Ubuntu 26.04's disagree on 4,672
characters. The runtime image has no locale of its own and gets the one of the toolchain, where the tests run.

The sanitizer build, which never ships, has no memory limit, may call `madvise` and may map with `MAP_FIXED` and
`MAP_NORESERVE`.

The build also hardens the binary: position independent, read-only relocations bound at start, no executable stack,
stack canaries and clash protection, checked C library calls, zeroed locals and branch protection.
`tests/hardening.sh` checks the binary that ships: what shows in its headers and symbols there, and the rest against
the compile commands, which the build records in it.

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
- **The limits on processor time are a backstop**, far looser than the caller's: for 200 files at the defaults the run
  has 3,031 s in all. The tight limit on a run is the caller's wall clock.
- **A file that needs more memory than the run has is not a status.** The tool aborts, as above. A hostile file of 1 MiB
  can ask for 1.5 GiB, and the Java grammar far more readily: 16 KiB of `a<a<a<` pass the 512 MiB of a run within
  0.1 s, before any time limit (measured 2026-12-29).
- All files of a list are held at once, so the caller bounds the size of a batch.

## Versions

- Any change to the letters, the columns or their meaning raises the integer in the `H` line. A reader refuses a version
  it does not know.
- The tool version is `<tools/aleph-syntax/VERSION>+tree-sitter.<release>+<language>.<commit>`, and for
  `parse-properties` the first part alone. Raise `VERSION` when our own code changes what a stream says; the other two
  follow `sources.pins`. The same input and tool version give the same stream.

## Building and testing

The `parser-build` stage of `Dockerfile` fetches the sources and compiles them (`parse-properties` needs none of them); only files listed in
`tools/aleph-syntax/sources.sha256` reach the compiler, and each must match its hash. The build needs GitHub.

```sh
make test-parser    # hardening; golden streams, limits, hostile input, also under ASan and UBSan; the sandbox
make corpus         # rewrite the golden streams after a deliberate change; review the diff
make check-corpus   # fail when they differ from what the parser writes
```

`make test-parser` runs as the worker's container does: no capability, no new privileges, a read-only file system and
uid 10001. The sandbox tests (`tests/sandbox.sh`) try each forbidden thing in a probe linked with the parser's own
sandbox code and look at the running parser from outside. They run a second time against a build with no sandbox, where
every check must fail. `tests/steps.sh` makes each step fail, in every shipped tool. Looking for leaks needs `ptrace`, so it runs without the sandbox too.

A new corpus file goes to `tools/aleph-syntax/tests/corpus/`, or to the `corpus/` of `tests/java/`, `tests/typescript/`,
`tests/tsx/`, `tests/properties/` or `tests/yaml/`,
and is written for this repository; `make corpus` adds its golden stream. Two files of one corpus may not differ in
their ending alone. `tests/suite.sh` puts every tool through the same checks with texts of its own language; the sandbox
tests run with `parse-kotlin` only, because all tools link the same object, and `tests/steps.sh` with each. `tests/properties.sh` holds what is
particular to `parse-properties`. `make -j3 test-parser` runs the tools side by
side. `make corpus` and `make check-corpus` also cover the `testdata/` of each language under `server/pkg/aleph/lang/`,
the corpora the Blood plugins are tested on; their tests pin what is read from each file.

## Reading in Blood

`aleph.core.SyntaxReader` takes the stream in chunks of any size and gives one tree per file. It is made with the id
and size of every file that was sent, checks what this page lists under "What a reader checks" and fails with the line
and the problem, never with a trap. It does not check the order of the files; the caller does. It also bounds what it
keeps: a node line at 127 bytes, another line at 4096, 100,000 files, a MiB of names, and for one file 2,000,000 nodes
and a depth of 2,000 unless the caller sets other limits. A file the tool reports as `unreadable` fails the stream. A
name maps to every symbol that has it, because a grammar can give one name to several.

### Changing the pins

1. Change the commit, and for tree-sitter the release, in `tools/aleph-syntax/sources.pins`. tree-sitter must accept the
   grammar's ABI version (`LANGUAGE_VERSION` in the grammar's `parser.c`).
2. In checkouts at those commits, write the new hashes into `sources.sha256`. A file the compiler now needs and the list
   lacks fails the build; add it. Check the licence files and `THIRD-PARTY-NOTICES.md`.
3. `make test-parser`, then `make corpus` and read the diff: a symbol that changed name or a tree that changed shape
   matters to the Blood plugins.
4. Parse real code again: every `.kt` file of Toadie, Flow and Lettuce had status `ok` at the current pins. Of their
   2,543 TypeScript and JavaScript files, 11 had `errors`. Ten write `typeof import("..")` as a type argument,
   which the grammar lacks, and one has U+0000 in its strings. A grammar with no `scanner.c`, as Java's, needs
   no line: `build.sh` compiles a scanner only where there is one.

Neither Dependabot nor `make image-check` sees these sources, so a fix upstream arrives only when the pins move.

## Another language

A language with a tree-sitter grammar (YAML is one) shares `tree.c`, which walks the tree. One without has a file
that says the two things `language.h` asks for: the symbols of its header, and the reading of one file. `properties.c`
is that. Both get the same frame: the list, the limits, the sandbox.

For a grammar, add a binding like `kotlin.c` (program name, language name, grammar), its grammar to `sources.pins` and
`sources.sha256`, a line to `languages` in `build.sh` and its pin to the licences copied there, its name to `PARSER_LANGUAGES` and `GOLDEN` in the `Makefile`, to
the checks of the `Dockerfile` and to `tests/build.sh`, its texts to `tests/suite.sh` and a corpus. The rest of the tool
does not know the language.
