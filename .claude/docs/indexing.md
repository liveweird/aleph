# Indexing

How a repository becomes elements and dependencies. **Nothing here is built yet.** This page holds what we measured
before building it, so that the design rests on numbers. The vocabulary is in `model.md`.

## What the experiments showed (2026-12-27)

The machine was busy during the runs, so read the times as rough and on the slow side. Blood 0.0.23, PostgreSQL 18 with
default settings, Toadie at `3489ed58` (643 Kotlin files, 8.3 MB).

| Question | Answer |
|---|---|
| Does Blood read files from Git correctly? | Yes: all 643 files are identical to what `git cat-file` returns |
| How long do parsing and reading the syntax trees take? | About 1 s for 2.1 million nodes (a 49 MB stream), with 3 MB of memory in the reader |
| How much memory does a table of 2 million names need? | About 300 MB |

## At the size we design for

The target is 50,000 files. These times come from generated data: 2 million elements and 6 million dependencies.

| Query | Time |
|---|---|
| Children of an element; dependencies of an ordinary element | 1 to 4 ms |
| The 300 most connected namespaces, files or declarations | 1 to 80 ms |
| Dependencies between the files or declarations of one scope | 60 to 190 ms |
| What points into a scope from outside | 1.1 to 1.4 s |
| Everything that points at one hub with 300,000 incoming dependencies | 1.6 s |
| Search by name for something rare | 3 to 4 s |
| The same search with a trigram index | about 2 ms |

The API answers one request at a time and ends it after 4 seconds, so the last four rows decide the design:

- Name search needs a trigram index from the start.
- A page and its total come from one query.
- Dependencies between declarations are also stored summed up, so that a hub and a scope's surroundings need no scan.
- An element's weight, by which the most connected are chosen, is stored and indexed.

Two smaller facts for the file walk: an executable file (mode 100755) is source too, and links are skipped.
