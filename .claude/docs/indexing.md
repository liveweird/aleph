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

## How far syntax alone gets (2026-12-27)

A prototype bound names with the planned rules and was compared with the compiled classes of Toadie, Flow and Lettuce.
The rules were written on one half of Toadie's files; the numbers come from the other half and from the other two
projects. All three have one author and one stack (Ktor, Exposed), so nothing is known yet about Spring or other styles.

| Measure | Toadie | Flow | Lettuce |
|---|---|---|---|
| Calls marked exact that are right | 100.0% | 99.9% | 100.0% |
| Dependencies between classes that are right, without what bytecode cannot show | 99.9% | 100.0% | 100.0% |
| Dependencies between classes found, exact ones only | 88% | 87% | 84% |
| Calls between declarations found, exact ones only | 91% | 91% | 79% |
| Dependencies between packages found, with candidates | 100% | 100% | 100% |

So what Aleph shows as certain can be trusted, and what it misses has to be visible. On Toadie 22% of the call sites
stayed unresolved, mostly because the type of the receiver is never written.

### Rules that came out of it

- **Exact:** own members, the same file, explicit imports, the same package, local functions, receivers with a written
  type or a constructor call as their initialiser, type names.
- A `private` top-level declaration of another file is invisible. Forgetting this caused 25 of the 30 wrong calls.
- An extension called without a receiver is exact only when the receiver's type is known to match, or nothing else fits.
- Inside an extension function, members of the receiver's type come before top-level names.
- An extension property without a written receiver is a candidate at most. On an unknown receiver it stays unresolved.
- When all candidates of a call are in one type or file, the dependency on that type or file is exact although the
  overload is not.
- Imports count as exact dependencies between packages.
- Simple inference is worth building: initialisers, expression bodies, `it` and loop variables over a written element
  type, and a small table of the standard library. It raises the share found by 3 to 5 points for class dependencies and by 9 to 15 points for reads.
- Known to stay wrong: a smart cast on `this`.
- For a Ktor plugin: `attributes[Key]` has the type of the key. That raised the share of Lettuce's calls found by 11 points.

### How to measure it again

Class files do not show constants, inline functions and erased types. Compared with them directly, even a perfect tool
seems wrong in 3 to 6% of the class dependencies and 6 to 11% of the package dependencies. So precision is counted without these three, or with the inline functions
read from the class files' source maps.
