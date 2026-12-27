# The model behind Aleph

What Aleph measures, how each measure is defined, and what we learned when we tried it. **Built** means the code
exists. **Planned** means the definition is settled enough to build, and the work is in `BACKLOG.md`. Change this file
in the same commit as the code it describes.

The goal is to comprehend a codebase and measure it. Checking code against rules and conventions comes later and uses
the same facts, so every fact keeps its exact kind and the lines it came from.

The numbers come from rough scripts run on Toadie's Kotlin code in December 2026. They test whether an idea is useful;
they are not Aleph's results.

## 1. Elements, containers, dependencies (built: the vocabulary; planned: the index)

**Elements and containment (built).** An element is something the code declares. It has one of seven categories: module,
namespace, file, type, extension, callable or value. Each plugin declares its own kinds and maps them to these
([plugins.md](plugins.md)). Containment is the place of declaration and is the only tree.

**Dependencies (built).** A dependency is directed and has a kind. Kinds map to nine categories: import, inheritance,
realization, extension, type use, call, access, annotation and wiring. The exact kind is kept, because "implements" and
"calls" mean different things to a reader. Inheritance takes over an implementation; realization promises a contract.
Its source is the element where it is written.

**What is counted (built: the flags; planned: the counts).** Neutral counts take only non-external elements of languages
and platforms. External elements are there so that a dependency has an end. A framework's elements, such as a bean or an
endpoint, describe a language element that is already counted, and are never counted as fields or methods.

**Extension and members (built: the dependency; planned: membership).** A block or function that adds to a type declared
elsewhere gets a dependency of category extension on that type, never a second parent. The members of a type are:

- its children;
- the children of each element that extends it and is of category extension, such as an `impl` block;
- each element that extends it and is itself a callable or a value, such as an extension function.

Nothing is stored twice. An extension function declared inside a class is a member of that class and of its receiver.

**Certainty (planned).** Every stored dependency will say how sure it is: **exact**; **container**, the reference lands
inside the target but the member is not in the source; or **candidate**, one of several it may reach. A name that syntax
alone cannot resolve stays visible as unresolved, with the reason. Aleph never guesses by matching names.

**Levels and roll-up (planned).** A dependency between two containers is the sum of the dependencies between what they
contain, so one graph serves every level. A level groups by the nearest ancestor:

- module: the nearest module, the element itself included, that is not only a part of another; where there is none,
  the outermost module. So a source set counts as its Gradle module, and test code is told apart by `is_test`, not by a
  node of its own;
- namespace, file: the nearest ancestor of that category, the element itself included;
- declaration: the outermost ancestor that is a type, extension, callable or value, which keeps top-level functions;
- member: the element itself.

An end with nothing at the asked level is drawn at the nearest coarser one. A dependency whose source is coarser than
the level is left out, so imports appear from the file level up. Counts stay separate per kind and certainty.

Elements are ranked and sorted by their exact and container dependencies. Candidates are counted beside them and never
added in.

**The inventory (built).** For each indexed commit: the files a plugin claims, with their bytes and lines, by language;
links, submodules and skipped files with a reason; and the number of files no plugin claims. A line ends at a line
break, and text after the last one is a line too. The totals count the files that were read, never the skipped ones.
[indexing.md](indexing.md) has the rules.

**Identity and revisions (planned).** An element is known by its containment path and, for a callable, its parameter
types, so it keeps its identity while its declaration keeps its place and signature. Facts belong to one revision of a
repository. Every result records the versions of the parser, the plugins and the rules, so a changed formula never looks
like a change in the code.

**What syntax cannot see (measured with a prototype).** Types that are never written, many calls on the result of another
call, the receivers of DSLs, operator calls and members inherited from outside the repository stay unresolved. On three
real projects the prototype found 84 to 88% of the dependencies between classes and 79 to 91% of the calls, and almost
everything it called exact was right. About a fifth of Toadie's call sites stayed unresolved. So graphs of packages,
files and types will be close to complete, and the graph of calls will be partial and has to say so. The numbers and the
rules are in [indexing.md](indexing.md).

## 2. Complexity (planned)

How hard a function is to read.

- **Cognitive complexity** is the main measure: one point per break in the flow of reading, plus one per level of
  nesting. Cyclomatic complexity is secondary; the two ranked functions almost the same (0.9).
- A function is judged by its percentile within its own repository, not by a global limit. The median was 1 and the 98th
  percentile 10, with a maximum of 61.
- Each score opens into the lines that caused it.
- Code is also written in property accessors and initialisers, enum entries and class headers, so a measure over
  callables alone would miss it.
- Code inside lambdas counts for the lambda. Otherwise functions that only register routes lead the list.

## 3. Change over time (planned)

- **Change frequency** is counted per function. A count per file gives every function in a large file the same value.
- A **hotspot** is complex and changes often. Both sides are percentiles, because multiplying raw numbers lets one side
  dominate.
- Renames and moves have to be followed, or history restarts at each of them.

## 4. Coupling (planned)

How far a change spreads. Two independent signals:

- **Structural:** the dependencies in the code.
- **Co-change:** files that change in the same commit, or in the same pull request. The two answer different questions
  and are never merged: 59 pairs were strong by commit, 24 by pull request.

What they say together:

| | Change together | Change separately |
|---|---|---|
| **Dependency in the code** | Expected | A healthy boundary (129 of 373 busy pairs) |
| **No dependency in the code** | Hidden coupling | Unrelated |

- Co-change covers every file, not only parsed ones. The strongest hidden pairs crossed file types, such as a Kotlin
  file and its configuration.
- A pair needs a minimum number of shared changes. Lift and PMI alone rank coincidences first.

## 5. Cohesion (planned)

Whether the parts of a container belong together.

- Link members that call each other or use the same property. Separate groups suggest separate responsibilities.
- Report only groups of three or more members. Shared properties alone flagged 75 of 90 larger classes; with calls and
  the minimum size, 2 of 90 classes and 14 of 115 files.
- Structure and co-change stay separate here too. The useful case is where they disagree.
- The share of dependencies that stay inside a package mostly follows its size (0.71), so it is only shown relative to
  size. Shared helpers and facades score low by nature.
- High cohesion is not proof of good design.

## 6. Knowledge (planned)

Who knows which part of the code, and where that knowledge is thin.

- Evidence is authorship and, with the optional GitHub source, review. It fades with time.
- **Bus factor:** the smallest number of people whose absence would leave an area without anyone who knows it.
- Commits that carry no knowledge are discounted: formatting, mass renames, dependency updates, generated code.
  Commits written with an AI assistant are weaker evidence that the human author knows the code.
- The subject is coverage, not performance. No leaderboards, no counts per person.

## Principles

- **No single score.** Separate signals are shown side by side, and every ranking says why an item is where it is.
- **A finding is a question, not a verdict.** False alarms were common in every experiment.
- **Every number opens into its evidence:** the lines, commits or dependencies behind it.

## Left out, and why

| Idea | Reason |
|---|---|
| Data flow inside functions, splitting a function by its outputs | Needs far more than syntax. Proposed for later. |
| Runtime coupling between services | Needs traces. Toadie works at that level. |
| Hotfix rate, review time, time to first pull request | They measure the process or people, not code. |
| Judging whether comments explain a decision | Static analysis cannot tell. |
| Concentration indexes for ownership (HHI) | One number that hides who. |
