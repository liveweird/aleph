# The model behind Aleph

What Aleph measures, how each measure is defined, and what we learned when we tried it. **Built** means the code
exists. **Planned** means the definition is settled enough to build, and the work is in `BACKLOG.md`. Change this file
in the same commit as the code it describes.

The goal is to comprehend a codebase and measure it. Checking code against rules and conventions comes later and uses
the same facts, so every fact keeps its exact kind and the lines it came from.

The numbers come from rough scripts run on Toadie's Kotlin code in December 2026. They test whether an idea is useful;
they are not Aleph's results.

## 1. Elements, containers, dependencies (built: the vocabulary, roll-up, weights and the index)

**Elements and containment (built).** An element is something the code declares. It has one of seven categories: module,
namespace, file, type, extension, callable or value. Each plugin declares its own kinds and maps them to these
([plugins.md](plugins.md)). Containment is the place of declaration and is the only tree.

**Dependencies (built).** A dependency is directed and has a kind. Kinds map to nine categories: import, inheritance,
realization, extension, type use, call, access, annotation and wiring. The exact kind is kept, because "implements" and
"calls" mean different things to a reader. Inheritance takes over an implementation; realization promises a contract.
Its source is the element where it is written.

**Members the build writes (built).** A getter, setter or wither that Lombok writes is no element, so the counts of
elements are those of the source. Where the text shows what is written, the link leads to the field behind it and is a
read or a write, and the field so carries the uses of its accessors. A class that calls its own getter uses its field.
The dependency's note names the written member and its annotation, so a reader finds the line that made it.
The method of a builder that sets a field is the same: it writes the field. A builder is no element either. What no
field stands behind is a link into the type: `log`, `builder()`, `build()` and the name of the builder's class are
`Container`, and `new Order(..)` of a constructor that Lombok writes instantiates the type. The rules are in [plugins.md](plugins.md).

**Settings (built: `.properties` and YAML).** The settings files of Spring, Quarkus and MicroProfile and the keys written in them
are elements, a File and Values ([plugins.md](plugins.md) "appsettings"). They count like code in the counts of elements,
files and lines, and they stand under Files and on the code map. They have no complexity and depend on nothing. Who reads
a key is followed in part, by the annotations of Spring and MicroProfile ([plugins.md](plugins.md)
"`spring` and `microprofile`"). No value is kept. A file's history is that of the whole file, changed where its content did,
comments and layout included; keys have none of their own. A settings file and code that change together are joined
where a read was found between them; where none was, it cannot be told. A test settings file is test code, and a settings file never makes product code of a module whose
code is all test code.

**Reads of settings, measured** on ten public and own projects (2026-12-30; 2,103 keys): 524 links from annotations, 232
exact and 292 candidate; 378 keys have a reader. `@ConfigProperty` is mostly exact (213 of 239): one file, one writing.
`@Value`, `@ConditionalOnProperty` and `@ConfigurationProperties` are mostly candidates, as those projects write a key in
several profile files or in another module. Of 510 pairs of a file and a key that a search of the text finds, Aleph has
502; the other 8 are written with a constant. 182 names are unresolved: no file of the repository defines them. Of 37
`@ConfigurationProperties` with keys below their prefix, 26 have a link. The keys below the other 11 stand in the
tests of other modules, belong to a longer prefix or are read by a condition, or name no member of the class. Before the Kotlin reader knew `$$"..."`, 7 reads of one project were lost. The rules on files that hide one another, on profile files, on the ways a
class is bound and on the same name in two spellings changed none of the 524 links and none of their certainties: the
ten projects have no case of them. What they guard against is in the tests.

**Endpoints, measured** on the same ten projects (2026-12-30): 1,072, on 1,039 handlers: Conductor 198, GeoPulse 366,
Komga 252, Apollo 236, Spring PetClinic 17, Quarkus Super Heroes 3, and none in the other four, whose routes are Ktor's
or GraphQL. PetClinic was built and started, and its `/actuator/mappings` lists the same 17 methods, paths and handlers,
and four more that Spring Boot brings itself. 204 of the 1,072 had a part that is not read (`…`) before constants were
followed (below). No dependency, unresolved name or other element of the
ten changed.

**Endpoints of Ktor (2027-01-01, tried in samples, not yet measured on a project).** The lines of such an endpoint
are those of its handler, from the call to the end of what it is given, where an endpoint of Spring is one line. All
endpoints of one function share that function's history, so a file of routes in one function changes as one.
An endpoint of a function that is mounted in several places is one element for each path, and one that a helper
makes is on the lines of the call of the helper, not of the handler inside it. Both follow what a client sees, an
address, more than what is written once: the number of endpoints can be larger than the number of routes in the code.
A route that is written where nothing says that a route receives it, as in a wrapper of a library, is counted and not
made, so the number can be smaller too. About 21 endpoints of the owner's projects write their path with a template of
constants, which is read; none of this is measured yet. A method is `…` where it is not known, and `ANY` only where
nothing around a `handle` says one.

**Certainty under imports of all (2027-01-01).** Some `kotlin.calls` that were candidates are exact now, chiefly in
routing code: a function of Ktor's routing that only one of the packages imported whole declares
([plugins.md](plugins.md#what-a-language-tells-of-common-libraries)). Numbers of fan-in, fan-out and groups that count
certain uses change with it in code that was already indexed, once it is indexed again. The same holds of
`embeddedServer` and the tests of an application under imports of all, and of what is called on the `Application` in
what `embeddedServer` is given. Links to the types of `io.ktor.resources` (`Resource`, `Resources`) can be certain
under an import of all of it too.

**Constants in the paths of endpoints, measured** on the same ten projects (2027-01-01): 190 of the 204 endpoints with a part
that was not read now have their whole path, 111 in Conductor, 60 in GeoPulse and 19 in Komga. The other 14 (13 in Apollo,
1 in Komga) stand in a class that may take a path over from a type outside. `javac` was asked for the value of each
mapping: all 165 Java handlers whose path names a constant have the path that it gives, and no handler has another one.
Komga's, in Kotlin, were put together by hand. In five made programs every one of 284 endpoints was as it should be: read,
or `…` where the name may mean something else or the text is no path. Nothing else of the ten projects changed. Indexing
takes at most a second or two longer: the fastest of three runs each was 22.0 and 22.9 s for Conductor, 14.0 and 15.6 for
GeoPulse, 6.2 and 6.7 for Komga, 12.3 and 11.4 for Toadie.

**Injections, measured** on the same ten projects (2026-12-31): 5,868 links from what is given an object to what provides
it, 3,916 exact and 1,952 candidate, in the seven projects that use Spring or Jakarta: GeoPulse 2,175, Conductor 1,747,
Komga 888, Apollo 882, DGS 138, Quarkus Super Heroes 25, Spring PetClinic 13. They join an interface to the class behind it, which
no name in the code does, in Komga most of all. Half of Conductor's are candidates because it has a class for each
database it can run on. 37 types are not found, 16 of them MapStruct's mappers, whose
classes are made when the program is built, and 54 have too many providers. None of 463 exact links by a supertype has another class of the type
that nothing known provides. No other dependency, unresolved name or element of the ten changed. An injection counts in fan-in and fan-out, once
with the code's own use of the type where both join the same two, so these numbers grew.

**Tables, measured** on the same ten projects (2026-12-31): 96, in GeoPulse 52, Apollo 34, Spring PetClinic 7 and Quarkus
Super Heroes 3. The other six map no class: Toadie, Flow and Lettuce use Exposed, Conductor JDBC, Komga jOOQ. 66
relations join them, 62 in GeoPulse and 4 in PetClinic, 53 exact and 13 candidate. Apollo maps 34 tables and writes no
relation between them. Hibernate 7.4.15 was asked for its own mapping, without a database: PetClinic's 7 tables and 4
relations are the same, and in a program of the forms that people write every table Aleph names is one that Hibernate
has. It corrected two beliefs: a class inside another has the table `Outer$Inner` by default, and `@Table` below a
single-table class is refused, not ignored. No other element or dependency of the ten changed, and no fan number; the
number of uses grew by the 66.

**Exposed's tables, measured** on the same ten projects (2026-12-31): 180, in Flow 80, Lettuce 66 and Toadie 34, with
every name as the source writes it; two take the name that Exposed gives. 164 relations join them (Flow 81, Lettuce 58,
Toadie 25), all exact. 2,348 dependencies say what reads and writes them, at 2,587 places: 1,588 reads and 999 writes,
all exact, 1,019 of the places in tests. A script that reads the source by itself found 1,846 statements written
directly on a table object, and each is told. The other 741 places are explained one by one: a short name that is set to the table, or
a join that names it. Not told are 13 relations of a table that is handed to a table class of the repository. No other
row of the ten projects changed, and no fan number; the use totals of what gets a new row did.

**Queries written as text (built).** A method that hands SQL or JPQL
to Jakarta Persistence, Spring or JDBC reads and writes the tables that the text names: `reads_table` and `writes_table` of
`jakarta`, `spring` or `jdbc`, one row for each table and certainty with its places ([plugins.md](plugins.md) "Queries
written as text"). A name that no table has is an unresolved name on the method, so a table that only migrations create
is in that list and not on the map. A statement that both reads and writes gives both rows, and a table counts once for
each, in the weights of links as a statement of Exposed does.

**Queries, measured** on the same ten projects (2026-12-31): 485 dependencies at 515 places, 282 that read and 203 that
write, in GeoPulse 391, Apollo 76, Flow 15, Toadie 2 and Spring PetClinic 1; half of them start in tests. All are exact
but two of Toadie, whose files import `java.sql.*`. 321 rows name a table that no code maps: read one by one they are
55 tables of migrations, tests and the database itself, and no other word of a text. Conductor and Komga have only
such. Two parsers were asked beside it. Of 1,143 texts that a script finds in the source, Hibernate's parser and
JSqlParser read 1,043 that Aleph reads too, with the same tables read and written in each; Aleph refuses what defines
or alters tables. The stored rows say the same as the parsers at 717 places and nothing else at any. Rare forms that no
project has were wrong at first, and are refused now. A generator makes statements whose tables are known by
construction, with misleading words in literals, comments and columns: of 240,000, none gave a table that is not there,
95 percent gave all, and the others were refused (3 percent) or gave fewer. The queries on `getEntityManager()` of a
Panache repository came with the repositories, below. No other row of the ten projects changed; fan numbers grew for
the classes around a query and around its table. The time and memory of indexing are the same within what two runs
differ by.

**Plain SQL of code on Exposed (built), measured** on the same ten projects (2027-01-01). Flow, Toadie and Lettuce hold
SQL in functions and constants that other code runs, so their tables looked unused where they are not. Such a text now
leads from the declaration that holds it to the tables of Exposed that it names ([plugins.md](plugins.md) "Plain SQL").
652 dependencies name a table this way, in Flow 392, Toadie 181 and Lettuce 79: 76 certain and 576 possible, 182 of them
in main code. Each was compared with the source by a script that shares nothing with Aleph's reader, and those of main
code, and what the script could not tell, were read by eye: none names a table that its text does not. A rough search had found
102 uses of a table by a file of main code that were missed (Flow 68, Toadie 34), and all are told. 16 texts of tests are
not, or only by another place of their function: parts of triggers and migrations, two statements in one text, and
sentences. The other seven projects have no table of Exposed, and no row of them changed.

**The tables page, measured** on the same ten projects (2027-01-01), of which seven have tables:

| Project | Tables | Packages that hold or use them | Pairs of a table and a package | Relations |
|---|---|---|---|---|
| Flow | 80 | 15 | 208 | 81 |
| Lettuce | 66 | 24 | 155 | 58 |
| GeoPulse | 52 | 118 | 360 | 62 |
| Toadie | 34 | 18 | 81 | 25 |
| Apollo | 34 | 22 | 82 | 0 |
| Spring PetClinic | 7 | 3 | 4 | 4 |
| Quarkus Super Heroes | 3 | 8 | 6 | 0 |

These count tests. The numbers of the API were compared with a count of our own from the stored rows, and none differed;
the slowest answer took 22 ms. Where entities lie in packages of their own, as in GeoPulse and Apollo, nearly every
table is used outside the package that declares it, so there "outside" says little. On Flow it says much: of 76 tables 42
are certainly read outside their package, most by one package that only reads (`reports`), and 2 are written outside it.

**Repositories (built).** Code that reads or writes a table through a repository of Spring Data or through Panache,
with no query written, gets the same rows as a query: the declaration that calls `save(x)`, and the repository's method
whose name is the query (`findByAppId`). Who calls that method gets none, so no statement counts twice
([plugins.md](plugins.md) "Repositories" and "Repositories and entities of Panache").

**Repositories, measured** on the same ten projects (2026-12-31): 352 dependencies, in Apollo 334 and Spring PetClinic
18, all exact; the other eight have no repository of Spring Data. A script that reads the source by itself expects 387
places, and Aleph has those and no other. Spring Data's own parser of names was asked about each of the 126 declared
methods that a name makes a query, and says read or write as Aleph does. In GeoPulse 127 dependencies are new by the
queries on `getEntityManager()`, which Panache's repositories take over; at 812 places of the ten projects the parsers
of queries now find the same tables as Aleph, and others at none. A generator writes programs in Java and Kotlin whose
reads and writes are known by construction, with types that look like a repository, methods that a fragment or an
annotation of the program answers, and supertypes that are not there: of 1,067 true rows in ten programs 897 were
found, and none was invented. 169 of the missed are in Kotlin, where a name that another interface declares is not
linked; the other has a class `…Impl` of its repository's name in another package. No other row of the ten projects
changed, but for the calls after `getEntityManager()` in GeoPulse, which are linked now; the use totals of what gets a
new row did. Time and memory of indexing are the same within what two runs differ by.

**Panache, measured** on the same ten projects (2026-12-31): 1,175 dependencies, 1,103 in GeoPulse and 72 in Quarkus
Super Heroes; 1,129 are exact and 46 possible, where an entity is handed to `delete` or a text is not read. A script
that reads the source by itself expects 1,245 places in GeoPulse, and Aleph has each. It has 23 more there and 5 in
Super Heroes, read one by one: they are calls in a form that the script does not know, or whole statements, and none is
wrong. In Super Heroes 7 places are missed, all in Kotlin. Panache was asked for the query that it makes of each of 499
texts, and Hibernate's parser what that names: always the entity's table, read or written as Aleph says. In five made
programs 659 of 758 true rows were found and none was invented; 88 of the missed are in Kotlin, the others whole
statements through a repository whose entity has no table. No other row of the ten projects changed. Time and memory of
indexing are the same within what two runs differ by.

**The names of Panache's types, bare calls in its companions, and `findByIdOrNull` (built, 2027-01-01).** A Kotlin
companion of a Panache entity that calls `find(..)` with nothing before it now reads or writes the entity's table, and
`repo.findByIdOrNull(id)` on a repository of Spring Data reads it. Measured on the ten projects: 545 links of GeoPulse went from possible to certain (calls 260, writes 242, reads 34, method references 7,
types 2) and 8 of Quarkus Super Heroes, nothing certain was lost, and the other eight did not change. GeoPulse has 8 more
names not found, all `java.util.Map.of` and `java.util.Set.of` written with their whole package (in the backlog). No
project uses a companion of Panache or `findByIdOrNull`, so these were checked in five made programs: 678 of 745 true rows
were found and none was invented. The missed are the forms that `plugins.md` says are not told. In the
earlier made programs of Panache 11 rows are gone, rightly: they were calls of `findByIdOptional` in Kotlin, whose Panache
has no such member.

**What an `EntityManager` is handed, measured** on the same ten projects (2027-01-01): only GeoPulse has such calls, and
269 dependencies came of them, all exact. `javac` was given the same sources and asked for the type of each argument: of
the 321 calls that should give a row Aleph has 319, each to the entity that `javac` names where it names one, and no row
beside them. The two missed are `em.remove(em.find(..))`. No other dependency, element or unresolved name of the ten
projects changed, but for the use counts of the tables and of the classes around.

**What a Kotlin type takes over from outside, measured** on the same ten projects (2027-01-01): 597 more dependencies
of `kotlin` and two of `quarkus`, in Flow 350, Toadie 194, Lettuce 48 and five in three others; nothing else changed
but the unresolved names that became them and the use counts. Nearly all are columns (`varchar(..)`, `long(..)`) in a
table class of Exposed; the rest are calls of an exception's or a repository's inherited function. Every type they lead
to in Flow, Toadie and Lettuce was looked up in the source, and takes over a class of a library. The first try had two
wrong ones, calls of functions that gRPC generates, which are refused since. In the made programs Aleph now finds 1,048
of 1,067 rows of Spring Data (897 before) and 730 of 758 of Panache (659 before), and invents none.

**Method references to repositories, measured** (2027-01-01): the ten projects have 13 that matter, 11 of them in tests
of Quarkus Super Heroes and two in GeoPulse. All 13 are told now, as seven new dependencies and in three that were there,
and nothing else changed but the use counts.

**Queries held in constants, measured** on the same ten projects (2027-01-01): 36 more dependencies and 22 more names
without a table, all in GeoPulse. `javac` was asked for the text that it makes of each constant, and a parser of SQL for
the tables in it: 47 texts, of which 38 are put together within one file, and Aleph names the same tables for each of
those, and no other. Of the rest six are `EXPLAIN` with a constant of another file, and three name no table. Nothing else
changed in the ten projects but the use counts that follow.

Measured on the 55 `.properties` settings files of five projects (2026-12-30): 1,436 keys, all written with `=`, one on
a continued line. Aleph lists the same keys as `java.util.Properties`.

In YAML a key is its dotted path, only a key with a value of its own is an element, and a list of plain values is one.
Measured on 34 YAML settings files (2026-12-30): 917 keys as SnakeYAML flattens them, of which Aleph lists 910 with the
same first and last lines; the other seven are placeholders that are no names. Two files of Komga are Gradle templates
with `\$` in double quotes, which is no YAML: they are read in part, 35 of their 67 keys.

**What is counted (built: the flags; planned: the counts).** Neutral counts take only non-external elements of languages
and platforms. External elements are there so that a dependency has an end. A framework's elements, such as an
endpoint, describe a language element that is already counted, and are never counted as fields or methods.

**Extension and members (built: the dependency; planned: membership).** A block or function that adds to a type declared
elsewhere gets a dependency of category extension on that type, never a second parent. The members of a type are:

- its children;
- the children of each element that extends it and is of category extension, such as an `impl` block;
- each element that extends it and is itself a callable or a value, such as an extension function.

Nothing is stored twice. An extension function declared inside a class is a member of that class and of its receiver.

**Certainty.** Every dependency says how sure it is: **exact**; **container**, the reference lands
inside the target but the member is not in the source; or **candidate**, one of several it may reach. A name that syntax
alone cannot resolve stays visible as unresolved, with the reason. Aleph never guesses by matching names.

**Container** is claimed only where the text shows why the member is inside the target: overloads of one holder that
syntax cannot tell apart, a member the language writes into a declaration (`copy` of a data class, `name` of an enum),
a field that an object type writes, a member that the build writes and that is not followed (below), a member of a type that an alias takes from other types, or a name a type does not
declare while it takes something over from outside the repository. A name that may as well come from somewhere else,
such as a member of a type below after a check or an extension from a library, is a candidate or stays unresolved. When
in doubt Aleph says so: it is better to find less than to claim a wrong exact or container.

**Levels and roll-up (built: the sums; planned: storing them).** A dependency between two containers is the sum of the
dependencies between what they contain, so one graph serves every level. A level groups by the nearest ancestor:

- module: the nearest module, the element itself included, that is not only a part of another; where there is none,
  the outermost module. So a source set counts as its Gradle module, and test code is told apart by `is_test`, not by a
  node of its own;
- namespace, file: the nearest ancestor of that category, the element itself included;
- declaration: the outermost ancestor that is a type, extension, callable or value, which keeps top-level functions;
- member: the element itself.

An end with nothing at the asked level is drawn at the nearest coarser one. A dependency whose source is coarser than
the level is left out, so imports appear from the file level up. Counts stay separate per kind and certainty.

The sums at the module, namespace and file levels are made when a revision is indexed (`aleph.core.Rollup`); the finer
levels are counted when they are asked for.

- **Written coarser** means that the source has nothing at the level and is itself of a coarser sort: a module at the
  namespace level, a module or a namespace at the file level. Any other source with nothing at the level is drawn coarser
  like a target: at the namespace level, a function in a file that sits directly in a module counts for the module.
- A namespace written inside a file, such as a nested module, has a file around it and is drawn there.
- **Outside a scope.** An end outside the scope of a graph is drawn at the scope's level, or the graph's where that is
  coarser, and stands for nothing the scope holds: a module around a source set counts without the set. A graph that
  reads the stored sums draws in two steps, so in the file graph of a package a dependency on a namespace written inside
  a file counts for the namespace of that file. The declaration and member graphs of the same scope name the inner
  namespace: they count from the dependencies themselves. No plugin shipped today nests a namespace in a file.
- **Inside one node.** A dependency whose two ends are drawn at one node is no edge. It is summed apart, per level, node,
  kind and certainty, and no graph draws it. It is what cohesion will be measured from. It includes what an element says
  about itself, such as recursion.
- A framework's element is grouped like any other, so one inside a class counts for the file of the class. A file that a
  framework declares is still a file at the file level; whether it should count as one is open ([plugins.md](plugins.md)).

**Weights (built).** Each element carries numbers over itself and everything inside it, by containment:

- **depends on:** places inside it that state a dependency on something outside it;
- **used by:** places outside it that state a dependency on something inside it;
- a dependency with both ends inside the element is neither. A method that uses its own class depends on it; the class,
  which holds both, does not;
- what is outside includes external and test code. These numbers are not filtered;
- **size:** the elements inside it, at any depth. A framework's elements are not counted. An external element counts what
  is inside it, which never adds to an element of the repository;
- **unresolved** and **references:** the references written inside it that stayed unresolved, and all of them, however
  they ended. A reference counts once, whatever its targets; a framework's dependency is no reference, so a name that a
  framework looked for and did not find is unresolved on its element and is no reference, and the totals that stand
  beside references leave it out.

The counts of depends on and used by are per target, as the stored rows are. A reference with three candidates outside
an element adds three to its candidates: that number counts possibilities, not places. Exact and container have one
target each, so they count places.

A weight follows containment, not a level: a module's numbers include its nested modules, which are nodes of their own in
the module graph. So a node's numbers need not be the sum of the edges drawn at it.

**Ranked by connections inside the repository; the displayed numbers count everything.** The most connected elements are
those with the most `connections`: exact and container places, in either direction, that join something inside the
element to something outside it, where both ends are elements of the repository and the place is not written in test
code. Candidates are never added in. Without the first rule the packages that call `String` and `List` most would come
first, which says little about the structure of the repository. An external element has no connections.

Elements with as many connections are ordered by exact and container **used by**, then by id, so that a level that holds
only test code still has an order. Every number shown, **used by** and **depends on** included, counts test code, so
`connections` is not a difference or a part of them that a reader can work out.

*Found (2026-12-27):* in three projects 69 to 72% of all places were written in test code, which was a little over half of
the files and about 65% of the lines. With tests counted, three of the six most connected types of Toadie were test
helpers; without them all six are types of the product (`EntityService`, `ConformanceService`, `Entities`, `UserService`,
`TelemetryMetrics`, `BlueprintService`).

**The inventory (built).** For each indexed commit: the files a plugin claims, with their bytes and lines, by language;
links, submodules and skipped files with a reason; and the number of files no plugin claims. A line ends at a line
break, and text after the last one is a line too. The totals count the files that were read, never the skipped ones.
[indexing.md](indexing.md) has the rules.

**Totals of a revision (built).** Elements by category, without external ones and a framework's; test and generated code
are in. Dependencies by category and certainty: every stored row, also those inside one element and a framework's.

**Identity and revisions (built).** A declaration is known by its file and a local key: its containment
path inside the file and, for a callable, its parameter types. It keeps its identity while its declaration keeps its
file, place and signature, and a renamed file keeps its declarations ([plugins.md](plugins.md) "Stable keys"). Facts
belong to one revision of a repository. Every result records the versions of the parser, the plugins and the rules, so
a changed formula never looks like a change in the code.

**What syntax cannot see (measured).** Types that are never written, many calls on the result of another call, the
receivers of DSLs, operator calls and members inherited from outside the repository stay unresolved. On three real
projects Aleph found 89 to 92% of the dependencies between classes and 94 to 95% of the calls between declarations, and
almost everything it called exact was right. Around a fifth to a quarter of the call sites stayed unresolved, most of
them calls outside the repository. So graphs of packages, files and types will be close to complete, and the graph of
calls will be partial and has to say so. The numbers and the rules are in [indexing.md](indexing.md).

**Libraries decide much of it (measured).** What a receiver from outside may have leaves the members of the surrounding
types as candidates, and a project written largely inside DSL blocks had only 66% of its calls found. Telling Aleph, as
data of the language plugin, what the routes, transactions and tables of Ktor and Exposed receive and answer to brought
that to 94%. The receivers, functions and properties that the data describes were chosen from what these three projects
use, and the percentages were then measured on the same projects, so they do not promise the same elsewhere: a project on
other libraries, or using other parts of these, should expect the lower figures.

Those three projects are by one author, and they did not cover overload sets, sealed hierarchies, wildcard imports or
generated code. A review with code written for these found links called exact or container that were wrong, none of which
the three projects had shown. So the figures say how Aleph does on code like that, not how far a certainty can be
trusted elsewhere. The wrong links by overloads, branches, implicit receivers, the order inside a type and the library
data are corrected and kept as test cases, as are those by operators, function types as supertypes, guessed receivers,
mixed literals and smart casts that are not followed. That is a list of what was tried and no proof: a member nothing in
the source shows still comes before a top-level name of the same spelling, which is named as certain. Of the last of those
corrections, the care about wildcard imports from outside costs most: where a file has one of a package nothing is
known of, `List` or `Pair` is a candidate, and so is what is called on it.

**Two packages imported whole (measured).** A file that imports `lombok.*` beside `jakarta.persistence.*` does not say in
its text which of the two `@Column` is, so both were possible: 3,801 of the 18,190 rows of annotations in one Quarkus
project, 590 in Conductor and 102 in Apollo, before the reader was told what the packages of the common frameworks declare.
What stays possible after that is what no listed version agrees on, and every name below a class that extends a framework's
type, since nothing lists all that such a type has.

**Asking with a query (built).** The query language ([query-language.md](query-language.md)) asks for elements by what
they are, what is measured of them and how they depend on each other, and its result is a list or a picture. A step of a
query and an edge of its picture read a dependency in the same way: a container stands for all inside it, and what lies
wholly inside the target does not count. What five questions found in the product code of Toadie, Flow and Lettuce on
2026-12-28, without tests and libraries:

| Question | Toadie | Flow | Lettuce |
|---|---|---|---|
| Functions over 15 in cognitive complexity that changed more than 10 times | 17 | 5 | 62 |
| Kotlin functions that nothing was found to call | 238 | 240 | 205 |
| Types that depend on each other both ways | 15 | 40 | 13 |
| Packages and folders that depend on each other both ways | 26 | 18 | 31 |
| Files that 50 places or more depend on, with 5 recent changes or more | 36 | 52 | 29 |

Two-way dependencies between packages are common in all three, while few types have them. No rule is drawn from that yet.
The functions without a caller are a list to start from and not dead code: Ktor starts many of them.

### From an endpoint to its tables

**Built: the worker finds and stores it, the API answers it (`getEndpoints`, `getEndpointWays`) and
[the page of the endpoints](web/endpoints-page.md) shows it.** For each endpoint, which tables the code behind it can
read and which it can write, with the shortest way to each.

- **Where it starts.** In the callable the endpoint sits in. Where that callable serves it (Spring, Jakarta REST), all
  that the callable does is the endpoint's. Where only the endpoint's own lines serve it (Ktor, where one function
  registers many), the start is what those lines call and use, and what is declared on them, without the lines of an
  endpoint written inside it. The plugin says which holds for its kind of endpoint.
- **A step** goes to a callable that is called, a constructor among them; to the method of the same name and parameters
  in a type below the one that holds the called method; or to a callable declared inside. Nothing takes the place of a
  method that the code closes (private, static, or not open where the language closes by default). The core asks for the
  category of a dependency and never for a language.
- **Certain and possible.** A call that may be another is possible. The method below is certain only where the called
  one has no body, there is exactly one below, and a chain of sure supertypes leads to it. A way is certain where every
  step and the use of the table are. For each table and access the shortest certain way is kept, and where there is none
  the shortest possible one, with the number of callables reached that use the table so.
- **Test code.** A way from an endpoint of the product never enters test code, and its tables are no end of it. An
  endpoint of test code is followed through everything.
- **An endpoint with no table** keeps the ways to the nearest 16 types and files it passes, and how many it passes in
  all. Nearest is by the shorter way of the two, and at one distance the certain one comes first.
- **Bounds.** No bound on the depth: in GeoPulse the farthest nearest table is 20 calls away, and a bound of 12 lost
  137 of its 1,775 ends (measured with SQL before this was built). One endpoint is followed through 20,000 callables, all
  endpoints of a revision through 20,000,000 units of work (a callable walked, a hop or a use gone through, a visit
  gone back over to keep a way, `indexing.md`), no more than 5,000 endpoints are followed, and 600 steps are kept for
  one. What is left out is counted (`persistence.md`, `WAYS_CUT`), and an endpoint that was not followed has no row
  rather than an empty one.

**Measured** on the test stack before it was built (2027-01-02), with SQL that asks for categories of dependencies only,
and before a table under a second name was followed, so Toadie has more since:

| Repository | Endpoints | Lead to a table | GET that can write | Endpoint and callable pairs | Most reached by one |
|---|---|---|---|---|---|
| GeoPulse | 366 | 336 | 15 | 34,896 | 940 |
| Flow | 118 | 108 | 1 | 6,992 | 257 |
| Toadie | 152 | 141 | 5 | 10,238 | 882 |
| Lettuce | 195 | 192 | 3 | 7,897 | 163 |
| Apollo | 227 | 195 | 0 | 13,026 | 244 |
| Conductor | 196 | no tables | | 171,538 | 3,774 |

A revision has 516 to 1,775 ends (an endpoint, a table and an access) and at most 1,402 to 10,314 steps to keep; one
endpoint has at most 29 ends and 302 steps. Of the paths of 1,517 endpoints there, 14 have a part that is not read (`…`, 13 of them the first),
23 a wildcard or a value of the code (`*`, `**`, `{*path}`, `${..}`), 8 take any method and none an unread one; the
longest has 11 parts and 105 characters. Flow declares 3 methods and paths twice, each pair on two handlers.

**Where it is wrong.** What is shown is in the code; a request may not take it, since no condition is looked at. And it
can miss:

- what runs around a handler and is not written on its lines (filters, interceptors, aspects, plugins, listeners of
  events, scheduled work);
- a call on a value that holds a function, and a handler kept outside the lines and only named on them;
- a table that a shared helper is given as an argument (`EventLog(database, GoalEvents)`): in Lettuce nine tables of
  events that endpoints use are said to be led to by none, which is why the page says that a way may be missed;
- what making an object runs without a call of a constructor: an initializer block, the first value of a property;
- code in the getter or the delegate of a property;
- a method in the body of an enum constant;
- a method inherited from a superclass that is not itself below the interface;
- a method that a compiler plugin opens and that is overridden: it is stored as closed;
- an override that writes a parameter type otherwise than the method above it;
- a call or a supertype that is only known to lie inside its target.

So "can write" is a lower bound too. It can also show too much: a helper that registers several routes is reached whole
from each call of it; a function with more places than the 20 lines that are kept makes what may be on an endpoint's
lines possible; and where a language does not say whether a method can be taken over, as TypeScript does not, a private
one is still followed below where a type below has one of its name and parameters.

## 2. Complexity (built: the scores, their sums, their spread, the API's answers and the pages that show them)

How hard a function is to read.

- **Cognitive complexity** is the main measure: one point per break in the flow of reading, plus one per level of
  nesting. Cyclomatic complexity is secondary; the two ranked functions almost the same (0.9). The depth of nesting and
  the part of the score inside passed functions come with them.
- A language reports **constructs** as neutral facts, each with the declaration around it and the construct that runs
  it, and the core scores them ([plugins.md](plugins.md) "Constructs of a flow"). The rules have a version,
  `FLOW_RULES`, which a revision keeps as its component `measures`. A revision without it was not measured, which is
  not the same as a score of 0.

**The rules, version 1:**

| Construct | Cognitive | Cyclomatic |
|---|---|---|
| Branch (`if`), loop, handler (`catch`) | 1 + the level | 1 |
| Switch (`when`) | 1 + the level | 0 |
| Case of a switch | 0 | 1 |
| Further condition of a branch (`else if`) | 1 | 1 |
| What runs when no condition held (`else`) | 1 | 0 |
| The first of a run of one logical operator | 1 | 1 |
| The same operator again in the run | 0 | 1 |
| `break` or `continue` that names its loop | 1 | 0 |
| A function written in place (a lambda) | 0 | 0 |

- Cyclomatic complexity starts at 1.
- The **level** of a construct is the number of branches, their further conditions and `else` blocks, switches, loops,
  handlers and passed functions around it in the same element. What a construct runs is a level deeper; what it tests or
  goes over is not. The chain of an `else if` stays flat, and `else { if }` does not.
- The **depth** is the deepest such nesting.
- **Runs of operators** are read from left to right, through parentheses: `a && b && c` is one, `a && (b || c) && d`
  is three, and a negation, a call or a comparison starts an expression of its own.
- **One case per entry** of a `when`, however many conditions it has, and none for `else`.
- **Nothing** is counted for `?:` and `?.`, for `try` and `finally`, for `return`, `throw` and a `break` or `continue`
  of the loop around it, or for `return@`. The first two are how Kotlin says what happens for a missing value without
  breaking the flow; counting them would make null-safe code look branched.
- **TypeScript and JavaScript** follow the same rules. `? :` is a branch, because it is the `if` of an expression and of
  JSX. `??` and `?.` are read as `?:` and `?.` are. A React component holds its JSX and its handlers, so long ones score
  high: outside tests the median of a function is 3 against 2 in Kotlin, and the 99th percentile 46 against 22 (Toadie,
  Flow and Lettuce together, 2026-12-28). A list across both languages therefore starts with components.
- **Java** follows the same rules. `? :` is a branch, as in TypeScript. A rule or a group of a `switch` is a case, so
  `case a, b` is one and two `case` labels that fall through one to the other are two.
- **Recursion** is not counted, so that no resolved name enters a score.
- A label or an annotation before the second `if` of an `else if` changes nothing; braces and parentheses do.
- A **declaration** has its own score: a local function and the members of an anonymous object are elements, whose
  levels start again. The **total** of an element adds everything inside it, by containment, up to files, packages and
  modules. Code is also written in accessors, initialisers, default values and the headers of classes and enum entries,
  and counts for the element that holds it.
- What an **anonymous object** passes to a supertype's constructor, and what it delegates to, is evaluated where the
  object is made and counts there.
- **Not measured is not 0.** A file that was not read has no score, and neither has one whose language reports no
  constructs. A total adds what was measured: an element with nothing measured in it has no score, and a module or
  package with some files unread has the sum of the others, which is then a lower bound. The revision says how many
  files were not read.
- **A lambda is no element.** Its code counts for the element around it, one level deeper, and the element keeps how
  much of its score lies in passed functions, so that one that only registers routes can be told apart. A page
  shows that share beside the score, never the score alone ([decisions.md](decisions.md)).
- **The part inside passed functions** is kept for a total too. It adds what an element's own lambdas hold and that of
  everything inside it. A local function or an anonymous object declared inside a lambda stands in it: all of its score
  counts in that part for the element around, though seen from itself only what its own lambdas hold does.
  Four things exist only with that code counted: the spread of the scores, cyclomatic complexity, depth, and the number of
  constructs where more than 50 add points. And an anonymous object that is an argument of another one, both inside a
  passed function, is also counted in the part of that other object, whose own functions do not hold it.

**The spread (built).** A function is judged by its percentile within its own repository, not by a global limit. A
revision counts how many callables have each total score, apart for those written by hand outside tests (`product`),
test code and generated code. Constructors and initialisers, the kinds that set a type up, are not among them: they
are 26 to 29% of the callables of three real projects, almost all score 0, and with them the median was 0 everywhere.
Their scores still count in the totals of what holds them. A callable of a file that was not read is not in the spread.

*Found (2026-12-27), rules version 1, on Toadie, Flow and Lettuce, outside tests and generated code:*

| | n | median | 90th | 98th | maximum |
|---|---|---|---|---|---|
| Toadie | 2,517 | 1 | 5 | 12 | 87 |
| Flow | 3,148 | 0 | 5 | 12 | 30 |
| Lettuce | 1,509 | 0 | 5 | 18 | 172 |

- Functions without a body, such as those of an interface, are among them and score 0.
- **Functions that register routes lead:** 8 of the 10 highest on Lettuce and 5 on Toadie, with nearly the whole score
  inside passed functions. The highest, 172, is a function of 530 lines.
- **A lambda around a whole body raises all of it:** a `sequence { }` adds 6 of the 26 points of one function of Flow.
  The depth counts a lambda that holds no construct.
- **A known property of the measure: how a missing value is written matters a lot.** 18 lines of Toadie score 23, a
  `when` over a sealed type with two `when`s in it and six one-line `if (x == null) x = value`. Written
  `x = x ?: value` they would score 5. It stays so: `?:` is the shorthand that costs nothing, and an `if` is a branch.
- Three of the highest were counted by hand from the source, to the same numbers.
- **Cost**, two runs each way: a job takes within 7% of the time it took (Toadie 5.2 s before and 5.3 s after, Flow
  6.8 and 6.4, Lettuce 3.7 and 3.8 to 3.9), and the first pass at most 4% longer. The worker's peak memory went from
  about 85 to 98 MiB on Toadie, 108 to 104 on Flow and 104 to 76 on Lettuce, which says that it depends on more than
  what the scores add.

**Stored (built).** Each element of the repository keeps its total, NULL where nothing of it was measured. An element
whose own code adds points also keeps what that code measures (cognitive, cyclomatic, depth, the part inside passed
functions), how many constructs it has and how many of them add points, and for the first 50 of those by line the line,
the level, the points, the role and whether a lambda is around it. Beside each total stands the part of it inside passed
functions. So both views of a score can be made, with the code in lambdas and without it. Only as built are cyclomatic
complexity, depth and the spread of scores. A measured element without these has an own score of 0; a lambda with no branch in it is all
the code of that kind such an element can have, and its depth is not kept.

**Answered (built).** `getRevision` says how the totals of the callables are spread, `listElements` gives each element
its total and sorts by it, and `getElement` adds what its own code measures and lists its constructs. The pages show them
([web/measures.md](web/measures.md)).

- Two groups, each absent on its own and never 0 where it was not measured: complexity, and fan-in and fan-out. The
  API reads both from what the index job stored. A revision says whether its fan numbers were counted (`fanCounted`).
- A revision without `measures` has to be indexed again. One in which no file could be scored has them with the version
  of the rules alone.
- **Every score has beside it the part of it inside passed functions.**
- **Percentile:** the share of the callables of the product's spread, in whole per cent rounded down, whose total is
  lower. Only a callable that the spread counts has one. The median, the 90th and the 98th percentile of the spread are
  the lowest score that at least that share of the callables does not exceed.
- **The level** of the fan numbers is the element's own, as for its list of dependencies. The `possible` numbers count
  what is joined by candidates only and are never added.

*Found (2026-12-27), on the same three projects:* 6,179 of 61,488 elements have a row (1.6 MB with its index), and these
list 15,372 constructs out of the 39,033 they hold; the rest add nothing. One function, the highest, has more that add
than are listed: 53, and the 3 left out carry 12 of its 161 points. **Listing every construct was tried first:** 49,200
of 64,504 listed ones added nothing, and the cut at 50 took points from 7 functions, among them the ones that lead the
list. **Keeping a row for every element with a construct** made 16,065 rows, 9,886 of them with an own score of 0. All
of those hold only lambdas without a branch; 4,570 nest them 2 to 8 deep, a depth that is now not kept. A job takes about
as long as before the scores were stored (Toadie 5.8 s, Flow 6.8 s and Lettuce 3.9 s in one run each; before, 5.7, 6.7
to 6.9 and 3.9 to 4.1), and the worker's peak memory was no higher even when every construct was listed.

## 3. Change over time (built: the commits, what they mean, and how often each piece of code changed; planned: the rest)

**The history (built).** Every commit the indexed one descends from: who wrote it and with whom, when, the first line of
its message that is not empty, its parents, and each file of any type that it changed, with the content before and after. A merge has only
what was written in the merge itself; the rest is in the commits it brings together, and would count twice. This is what
Git says, as written. What it means is stored apart from it, with the version of the rules (below). Merged identities,
bots and which commits count are decided when something is measured.

Tried on the whole history of Toadie, Flow and Lettuce (3,939 commits, 41,286 changes in commits that are no merges):
every commit, parent, author, date, path, kind and content id was the same as `git log` gives.

- **Merges with content of their own:** 24 of 387 in Toadie, 101 of 546 in Flow, 10 of 402 in Lettuce. It is mostly how a
  conflict was resolved, so it can hint at conflicts without the GitHub API.
- **A limit of 20 files for a large commit is too strict here:** it would leave out 20 to 22 % of the commits that are no
  merges, and one of 50 files 4 to 6 %.

The questions this section is to answer:

| Question | Signals, side by side | Where |
|---|---|---|
| Which code is likely to break? | Complexity, recent change frequency, share of fixes | Hotspots, below (built) |
| Which code never gets finished? | Share of fixes, repeated edits of one place, complexity that rises with the fixes | Patch magnets, below |
| Where do people get in each other's way? | Files changed on both sides of a merge, conflicts | Parallel work, below |
| What belongs together, or does not, against what the structure says? | Co-change beside dependencies | Sections 4 and 5 |
| Who knows it, and does anyone still? | Authorship and review, fading with time | Section 6 |

**What a commit counts as (built).** Worked out by rules after the commits are stored, and never stored as if Git had
said it.

- **Its kind:** feature, fix, revert, refactoring, upkeep, or unknown. Read from the first line of the message: a word
  such as `fix:` before the first colon, then a few plain words. Unknown stays unknown and is shown as such; it is never
  counted as "no fix". A merge has no kind.
- **What a changed file is**, by the least that explains the change: nothing, layout, comments, imports, renamed names,
  or real code. It is a property of a file in a commit, not of the commit. Names count as renamed only if each was
  replaced everywhere in the file and the same commit renames what they stand for; otherwise another thing is used now,
  which is real. Lock files go by their name. Files that no plugin parses are not compared, and that is said.
- **A comment-only change is not mechanical.** It will be left out of change frequency, but someone who explains code
  knows it.
- **A renamed file:** a deleted and a new file of one commit with the same content, or at least half alike by lines.

Tried on Toadie, Flow and Lettuce. **Kinds:** of 150 messages labelled by hand before the rule was written, all 25 that
it calls a fix are fixes (29 were labelled so), and 36 stay unknown. Of all commits that are no merges, 1 of 831 is
unknown in Toadie, 8 of 889 in Flow and 185 of 884 in Lettuce, whose messages rarely start with such a word. **Changes:**
of 7,352 modified Kotlin files 6,746 are real, 410 comments, 106 names, 86 imports and 4 layout. Mechanical changes are
thus rare here, about 3 %. A second script written apart from it agrees on 7,343; the other nine were read. **Renames:**
220 found where `git log -M50%` finds 221, and 212 are the same.

- **A known weakness:** where a commit renames one of two similar things, a use that moves from one to the other can be
  taken for a rename.

- **A very large commit** is not mechanical because it is large, and no measure of a single piece leaves it out. Only
  co-change does: a commit of 500 files would make 125,000 pairs that say little. The line is drawn at 50
  files (section 4).
- **The unit of change** is the commit or the pull request. A pull request is taken from the merge that brought it in:
  285 merges in Toadie, 425 in Flow and 135 in Lettuce name one. Where pull requests are squashed, the commit is the
  pull request, and its co-authors are in the message. What is counted by one unit is never mixed with what is counted
  by the other.
- **One piece of code through time.** Renames and moves have to be followed, or its history restarts at each of them.

**Measures of a piece of code (built, unless a point says otherwise).** A piece is a declaration of a file that is parsed,
or the file itself. They roll up through the containers like any other measure. Files of other languages have none yet.

- **What changed in a function** is told from its own code: without comments and layout, and without the declarations
  nested in it, which have a history of their own. Comment-only and mechanical changes do not count, and neither does the
  commit that created it. Merges are left out, even those with content of their own.
- **Followed** through renamed files, and within one commit: where only its parameters changed (same name and holder, and
  one candidate), where its code is the same under a new name or in another file, and where it was renamed together with
  what it uses, so that its code is the same but for the names. The last two need 12 leaves of syntax, because short
  functions are alike by chance. A body that is only similar starts a new history.
- **What holds a changed piece changed too**, at every level, also when the piece is gone today. A package or module does
  not count what happened in files that are gone.
- **Where the beginning is not known, nothing is measured.** That is so for what was written inside a merge, for what was
  added or renamed on one branch while the other renamed the file, and for what is in a file of which an old version could
  not be read. A count from the middle on would look like a whole one.
- **What a framework made of a declaration**, such as an endpoint, is written there and nowhere else. Its counts are those
  of the declaration said again, and what holds the two counts them once. It has no complexity, no fan and no hotspot.
- **Change frequency:** the commits that changed it. A type, a file or a package counts distinct commits, not the sum of
  its functions.
- **Recent change frequency:** the same with each commit weighted by its age, halved every 90 days and counted back from
  the date of the indexed commit, so that the same revision always says the same. It stands
  beside the plain count: one says what is worked on now, the other what never settled.
- **Not measured is not 0:** without a complete history, read whole by the present rules, there are no numbers.
- **Size of the changes (planned):** lines added and removed, and the number of separate places in the file. It is context and not
  a weight, because one large paste would count more than ten careful edits.
- **Share of fixes:** the fixes and reverts among the commits that changed it and whose kind is known. It is about the
  code, never about who wrote it. It is shown with the number of commits it rests on and the number of unknown ones, and
  not below 5 commits of a known kind.
- **Complexity trend (planned):** its cognitive score after each commit that changed it.

Tried on Toadie, Flow and Lettuce, over their whole history:

- **Against `git log -L`,** 300 functions: of 1,191 commits that Aleph counts, 1,151 are in Git's list. The rest are of
  functions that moved to another file, where Git stops. What Git lists beyond that was read by sample: comments,
  neighbouring lines, pure moves, a renamed type.
- **Counted again** by a second program from the same rows: the same for all 9,856 ranked functions.
- **Not measured:** 71 of 24,928 functions, 8 types and one file. All of them begin in a merge.
- **The 90 days:** with 30, 180 or no halving at all, 19 or 20 of the first 20 hotspots stay the same, and 16 for Lettuce
  with 30. So the exact number matters little, and 90 stays.
- **The minimum for a share of fixes:** from 5 commits on, no function has only fixes. At 5 the share still spreads by
  about 0.28 by chance alone, so it is a hint and not a rate.
- **The hotspots, read in the source:** at the top is code worth reading: a job that does everything in one function, a
  lookup with many cases, and route functions of 200 to 530 lines changed 24 to 50 times.
  After about the 20th place the list thins out.
- **A known weakness:** a function that registers routes or wires things up changes with every handler passed to it. Its
  points sit in those, and so does what changes. Following each passed function on its own would tell them apart.

**Patterns to look for (built: hotspots; planned: the rest).** Each is a list of places with the signals beside them, ranked by percentiles within
the repository. Multiplying raw numbers lets one side dominate and hides which one it was.

- **Hotspot:** complex, and changed often of late. It is ranked by the lower of its two percentiles within the
  repository, so it has to be high in both. The plain count and the share of fixes stand beside them.
- **Patch magnet:** a place that gets small repairs again and again. A high share of fixes, several commits that touch
  the same lines or function within weeks, and a complexity that rises with the fixes. It is often not the largest or
  the most complex code, so a list of hotspots can miss it.
- **Unstable foundation:** much depends on it (fan-in), and it changes often. Whether each change also reaches far has to
  be measured: fan-in beside the number of changes does not say it (below).
- **Parallel work:** files changed on both sides of a merge since the two parted. Both sides can be reached from `HEAD`,
  so it needs no other branch and no GitHub. A merge with content of its own in such a file hints that there was a
  conflict. Route lists, wiring, shared enums and migrations are expected here; the question is whether they could be
  split. A squashed or rebased pull request leaves no trace of it.

From what size on a commit says nothing about co-change was tried: more than 50 files (section 4, "Co-change, tried").

**Changes that reach many (built).** Shared code that keeps changing disturbs those who use it. For a
file and a type the index job counts the changes that reached at least 5 others, all of them (`reaching`) and with the
half-life of 90 days (`recent_reaching`).

- **A change reaches** who surely uses a function or value that the commit modified, itself or through other functions
  and values of the same file or type. A change to a private helper thus reaches those who call the public function in
  front of it. Candidates and imports do not count, and neither does who only names a type.
- **A changed constructor reaches who creates the type:** every *exact* call of a type is a use of its constructors, from
  inside the file too. So a function that creates it hands the change on. A call that only lands inside the type
  (certainty `container`) is one of something it has from outside, such as `use` of an `AutoCloseable`, and creates
  nothing. The generated `copy` of a data class looks the same, so who only copies is not counted.
- **What a commit added reaches nobody,** and the commit that created a file is no change of it.
- **Others** are files for a file. For a type they are declarations inside no other, for a nested type too, whose fan-in
  counts members: it can be used by six and still reach one.
- **Test code is reached only by changes of test code,** as in fan-in.
- **The evidence is kept:** for each such change how many it reached and through which member most, and for a file what
  its changes went along to at most 200 others.
- **NULL is not measured:** without a count of changes, without a fan-in, and in a revision counted before 0.7.0.
- **Checked against the trial query** on Toadie, Flow and Lettuce: the same 446 changes that reached many and the same
  4,145 lines from functions to files.
- **Checked against the source,** for the first ten files of each project, with `git show` and a text search instead of
  Aleph's own tables. All 835 direct lines name the function or type in the file that is said to use it. Of 191 changes
  187 have a changed line inside the function named; in the other four the file or function had another name then. The
  first run found the calls of `use` above, which had been counted as creations: 6 changes of files and 6 of types.
- **It costs nothing that can be measured:** both versions need the same time for a job, and the worker peaks at 118 MB
  in both (three projects, alternating runs).

**A period (built).** The history can be narrowed to the last N days, weeks or months, or to a span of days. Every sum
is made when asked, from the rows of each commit, with no new index.

- **A day is a UTC day, and a commit belongs to the day it was authored,** the date the lists show and the weight uses.
- **"The last N" counts back from the day of the indexed commit,** that day included, as the halving does. A revision
  always answers the same, and a repository indexed a month ago still shows its last 90 days.
- **Nothing is halved inside a period.** Every change counts once, so the recent changes are the changes: the period
  says what recent means. The top 20 hotspots are nearly the same without any halving.
- **What follows the period:** changes, fixes, the unknown ones, the changes that reached many, the lists of commits,
  hotspot, and for files that change together what they share and what each changed. What created an element stays the
  commit it was, also where that is outside the period.
- **Hotspot in a period** ranks the same callables by the same complexity and by their changes in the period, and takes
  the lower. In a short period most have none, so the list reads as what changed, the most complex first. One element
  alone does not say its hotspot: it takes all of them to place one.
- **Files that change together** keep the rule of 5 shared commits, among the pairs of the whole history. A pair with 5
  in a period has 5 in all, so it is among them, unless it was one of the weakest ones left out.
- **What does not follow,** because only sums over the whole history are stored: how many others all changes reached
  together and what a file's changes reached, how many commits co-change counted and left out, and the sums of the
  revision. The graph and queries read the whole history too.

**Unstable foundations, tried (2026-12-27)** on Toadie, Flow and Lettuce, without test code. This is what the measure
above rests on:

- **Fan-in beside recent changes, ranked as hotspots are, mostly finds large services that grow.** A commit that adds a
  function to a class with 190 users reaches none of them. Lettuce's `NotificationType` is second in its list with 25
  changes, and nearly all of them only add entries.
- **What tells them apart is what a commit changed.** A change *reaches* those who use a function or value that it
  modified, directly or through others of the same file or type. A changed constructor reaches those who create the type.
  Who only names the type is not reached.
- **Of 221 types with a fan-in of at least 5 and at least 2 changes, 174 never had a change that reached 5 others,** and
  neither had 148 of 229 files. Of all their changes 13 % did. Of the first ten types by the two signals alone, 2, 3 and 5
  never had one.
- **Functions one by one give no list:** 2, 1 and 4 have both a fan-in and a number of changes of at least 5.
- **Files rather than types:** `Guards.kt`, `Distribution.kt` and `EntityValidation.kt` are shared functions outside any
  type, which a list of types would miss.
- **Among the first five, ordered by the recent changes that reached 5 others:** `EntityService.kt`, `ReadLedger.kt`,
  `ReportDrill.kt`, `Stream.kt` (a heartbeat that 21 others call), `UserService.kt`, `NotificationService.kt`. With 3
  instead of 5, 9 of the first 15 files stay in each project; with 10, 5 to 10 do.
- **A subclass is not reached by the constructor of its base class.** `class A : B(1)` is stored as an extension and not
  as a call. The three projects have 29 such pairs inside the repository.
- **What it cannot see:** the users are those of today, not of the day of the change. What a commit removed has none
  left, and a new enum entry or interface member counts as reaching nobody.

## 4. Coupling (built: fan-in and fan-out, showing them, co-change by commit, and groups by coupling)

How far a change spreads.

**Fan-in and fan-out (built).** Each element of the repository keeps how many others depend on it and how many it
depends on. This counts elements, not places: a helper called forty times from one class is one counterpart.

- **At the element's own level.** A module, a namespace, a file, a declaration (a type, extension, callable or value
  inside no other) or a member (one inside another). A counterpart is what the list of the element's dependencies shows,
  placed by the levels (section 1), so a file can count a package or a module that it names as a whole. The list also
  shows rows written in test code and rows whose other end is outside the repository, so it can hold more than the
  number counts. Asked with `external=false` the list leaves the second out and says how many.
- **Each counterpart once,** however many places, kinds and files join the two. A declaration inside no other stands
  for all it holds, so what its members depend on is its own, and what joins two of them is nobody's. A member stands
  only for itself, and so does a nested type: what its own members depend on, and what depends on them, is not in its
  numbers. A member counts every other element, its neighbours in the type included.
- **Two numbers, never added.** `fan_in` and `fan_out` count the elements joined by at least one exact or container
  dependency, `fan_in_possible` and `fan_out_possible` those joined only by candidates. Of the names that were resolved,
  the truth lies between the first number and their sum. What a name that stayed unresolved, or a file whose references
  were not read, would add is in neither.
- **A field's fan-in includes who uses it through a written accessor** (section 1): `getName()` of Lombok counts for
  `name`.
- **Both ends in the repository.** A library is no counterpart.
- **A query is the one use of a table that no code name stands beside.** A row from a text counts, as every row does, for
  the declaration around the method and the declaration around the table: a repository and the entity it queries are
  counterparts, and their files and packages, though neither names the other. A method of a class counts no table.
  The one other such use is a statement or a column of Exposed that names its table object by a type alias: the code
  reads the alias, so the row makes the declaration around it and the one around the table counterparts.
- **What a framework made is no counterpart:** a field whose relation joins a table counts the class that it is typed
  with, and not the table of that class as well, and a column of Exposed that refers to another table counts the object,
  not its table, as does a statement that reads or writes it. Its list of dependencies shows both.
- **Test code counts for test code only.** For an element that is not test code, the places written in test code are
  left out before anything else: what only tests use is used by 0 elements, and a module whose tests surely use
  something that its other code only may use counts it as possible. An element of test code counts every place. So does
  a module or a package in which every file is test code, whatever its own flag says: a build's module of integration
  tests, or a package of sources without a build system whose files are tests by their paths. Only the count treats it
  so; nothing stored about it changes.
- **NULL is not measured and never stands for 0.** An element from outside has no numbers, and neither has a part of a
  module (a source set), which no level draws as itself. Nothing is measured where no file was read among all that the
  element holds: a skipped file, and a package or module that holds only such. `fan_out` and `fan_out_possible` are also
  NULL where none was read for its references. A module holds the modules declared inside it, so one whose own files
  were all unread, but that holds a module that was read, says 0 and not NULL. This way a root that only holds other
  modules has a value, by which a reader tells that the revision was measured. **0** says that something of the element
  was read and nothing was found.
- **A language whose names are not read** (it declares no kind of dependency and its files are code; no shipped one, now
  that Java's are read) has neither number for any of its elements: nothing could have been found to use them. A package
  or module that holds only such has none; one that also holds another language shows that one's numbers, a lower bound.
- **Data** (settings files) names nothing, so what it depends on is 0 and not unknown: a file or key of it, and what
  holds only such, has `fan_out` 0. Who uses it is followed only in part, and a framework reads many settings by itself
  (`server.port`). So it has a `fan_in` only where something was found to use it, sure or possible, and NULL otherwise:
  never 0, which would read as "nothing uses it". The API then gives the one number without the other. What holds code
  too shows the code's numbers.
- **Two languages in one repository** are counted together: a Java class that only Kotlin uses is used. The kind of such
  a dependency is one of the language it is written in, and follows what it reaches and not how it is written.
- **A lower bound.** A name that stayed unresolved joins nothing, so both numbers can be short: the element's
  `unresolved` says by how much at most for fan-out, and the revision's share of resolved names is all there is for
  fan-in. A file whose references were not read lowers the fan-in of what it uses.
- **The rules have a version** of their own, `coupling` in `revision_components`. Numbers of two revisions compare only
  where it is the same. It is 2 since a setting that something reads has a `fan_in`.

**What it gave on three projects** (Toadie `3489ed58`, Flow `ca883a2b`, Lettuce `57b7c95b`):

- **Fan-in is led by central services, table objects and test fixtures:** Toadie's `EntityService` 190, Lettuce's
  `Users` table 183, Flow's `SyncedStubFixture` 158 (test), `MetricsTables` 144 and `Connections` 131. The guessed part
  of the ten highest on each project is at most 1.
- **Fan-out is led by test classes:** 6, 8 and 8 of the ten highest types. A list by fan-out should leave test code
  out. Among product types, `EntityService` leads with 126, then `DataSourceService` with 63 and 7 guessed.
- **Read against the sources** (five of fan-in, two of fan-out): a second listing from the dependencies gave the stored
  numbers; every product file that writes the name of a type with a high fan-in has a counterpart in it, except where it
  declares a type of that name itself; some counterparts never write the name and use the type through what a call
  gives. The stored numbers of all elements of the three revisions equal those of the slow count in the tests.

Two independent signals in all:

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
- **Three numbers for a pair,** never one: how many changes the two share (support), how often a change of the one comes
  with a change of the other, in each direction (confidence), and how much more often that is than by chance (lift,
  whose logarithm is PMI). Confidence says who follows whom. Lift keeps files that change all the time, such as a
  README, from looking related to everything.
- Mechanical changes and very large commits are left out (section 3).
- **Scattered change:** a commit or pull request that is no mechanical change and touches many modules. One of them is a
  feature; the same modules again and again say that one responsibility is spread over them. The finding is the group of
  modules, with the changes that show it.
- **What hidden coupling can be:** a rule that both ends know, copied logic, a shared table, or a setting and the code
  that reads it. History shows that something is there, not which of these.

**Co-change by commit (built)** for files of every type. By pull request, and of functions, packages or modules, it is
not.

- **What is counted:** the commits that changed both files under any of their names, where the change is one of code or
  of a file that is not parsed. Not merges, not commits of more than 50 files, and no pair with fewer than 5.
- **What the code has between two files** is one of four: a sure dependency, only possible ones, none, or it cannot be
  told. None is said only where both files were read as a whole: not where a part could not be parsed. A name that stayed
  unresolved can still hide one.
- **Set aside,** with the reason, and hidden at first: a pair with test code, with a document, of two translations of
  one text, or with a file that a tool writes. Told from the paths and the first lines, so it can be wrong.
- **Two lists,** because they answer different questions: pairs without a dependency, and pairs for which it cannot be
  told. The second is some ten times as long: 322 beside 16 in Toadie, 262 beside 26 in Flow, 534 beside 39 in Lettuce.

**Co-change, tried before it was built.** Pairs of files on Toadie `3489ed58`, Flow `ca883a2b` and Lettuce `57b7c95b`, counted
by a throwaway script from the stored history: by commit, renames followed, without merges, mechanical and comment-only
changes and lock files. Only files that are still there. "Kotlin pairs" are two parsed files outside tests that no
dependency joins, not even a possible one.

| | Toadie | Flow | Lettuce |
|---|---|---|---|
| Commits of at most 50 files | 799 of 826 | 852 of 887 | 834 of 882 |
| Pairs that share 5 of them or more | 2,035 | 2,064 | 2,299 |
| Kotlin pairs among these | 16 | 26 | 39 |
| Pairs outside tests of which one file at least is not parsed | 1,139 | 1,082 | 1,345 |

- **Few Kotlin pairs are worth a reader's time.** Of the 56 with the most shared commits, up to 20 a project, 6 were:
  the same import steps for two kinds of things, their routes, two Jira streams that got each fix twice, two reports with
  one rule for drift written twice, two reports with one query, and two lists of all kinds of notifications. The commits
  of all 56 were read, the code of about 15; so the 6 are a lower bound. The rest are mostly hubs and sibling routes
  that broad commits touch together.
- **Pairs of Kotlin and another language were better.** The four whose code was read were all worth it: limits and
  grammars copied into the web app, a list of stages, wording that has to match the translations, and labels for each
  kind of notification. Whether code joins such a pair could not be told, since only Kotlin was
  parsed. With TypeScript read too, 748 of the 1,118 pairs still cannot be told, and
  in each at least one of the two is no code.
- **Most of the others are known beforehand:** two translations of one text, documents, the changelog and its version,
  the API's description and what is generated from it. They need a way to be left out.
- **Order by the weaker of the two confidences,** so that both files have to follow each other. It puts 5 of the 6 among
  the first five of their project. By shared commits hubs come first, and by lift alone small coincidences do.
- **At least 5 shared commits, of at most 50 files.** With 30 files 3 of the 6 are lost. With 100 files the lists are 1.3
  to 2.3 times as long, with 3 shared commits 4 to 8 times, and most finds sink. The lines were drawn on the findings
  they are judged by.

**Groups by coupling (built).** The owner's question: do the packages and modules match how the code hangs together? The
index groups the files of product code, and the graph page draws them. The rules:

- **What is grouped:** files of the repository that are neither tests nor generated.
- **What ties two files:** their exact and container dependencies, by the logarithm of the places. An import alone
  counts little, a candidate nothing. What many files use counts less for each of them (divided by the root of its
  users), or shared code ties everything together.
- **What a group is:** the Louvain method runs 30 times, each time without a twentieth of the ties. Files that no run
  takes apart stay together, and such sets are joined while on average they share a group in at least half of the runs.
  Parts of the code with no tie between them are never in one group. In a part with more than 3,000 such sets only the
  first runs are compared, down to one, whose groups are then taken as they are.
- **What is said of it:** a file has the share of the runs in which it stands with its group, and is steady from 70%. A
  group is settled when it has at least three files and is steady itself. It is named by up to three words that are
  common in the names of its files and rare elsewhere, and by its most central file where no word is.
- **Two sizes:** fewer, larger groups (`COARSE`, shown first) and more, smaller ones (`FINE`).
- **The rules have a version,** the component `groups`. A revision without it was not grouped, which is not the same as
  having no groups.

It was first tried on 2026-12-28 on the product files of Toadie, Flow and Lettuce with a script outside Aleph, server
and web app apart. "Alike" is the adjusted Rand index: 0 is chance, 1 the same groups.

| | Toadie | Flow | Lettuce |
|---|---|---|---|
| Server: groups alike packages | 0.41 | 0.50 | 0.40 |
| Web app: groups alike folders | 0.01 | 0.00 | 0.01 |
| Server: groups alike each other when 5% of the ties go | 0.72 | 0.77 | 0.72 |
| Web app: the same | 0.66 | 0.64 | 0.62 |
| Web app: files with one word in their names that share a group (by chance) | 72% (28%) | 66% (25%) | 63% (24%) |
| Web app: the same for a folder (by chance) | 51% (47%) | 63% (56%) | 61% (42%) |

- **The packages of the servers follow the coupling in part, the folders of the web apps not at all.** Those folders are
  layers (`components`, `hooks`, `utils`), and the groups are features: all 27 files of Flow named for the home report
  stand in one group. That is another way to cut and no fault.
- **Large packages fall into parts that read like topics.** 14 packages have two lasting parts of three files or more,
  and by the names of the files 10 of them are clear: Flow's `reports` into home, code activity, deep dive and data
  quality; its `ingest` into data sources and sync jobs; Lettuce's `users` into users and career positions. Judged by
  the names, not by reading the code.
- **Single files in the wrong package are few, and mostly not wrong.** 21 of 984 files went with another package in 90%
  of 40 runs. Read against the sources, 5 were worth a reader's time, 6 in doubt, 10 not. Worth it: `MetricsSettings` of
  Flow (used by 35 files of `reports`, 5 of its own package), an export read only `conversion` uses, and the registry of
  telemetry that lies in `plugins` in all three. Not worth it: what lies between two packages on purpose, such as the
  interface the connectors implement, and helpers with one user.
- **The groups are only fairly steady.** One in several assignments changes when a twentieth of the ties go, and how
  shared code is weighed moves the parts of a package (alike 0.2 to 0.7). So a picture has to show what lasts over many
  runs and leave the rest open, and must not name a file misplaced on the word of one run.

What Aleph itself finds on the same three projects (2026-12-28), the smaller groups in brackets:

| | Toadie | Flow | Lettuce |
|---|---|---|---|
| Server: groups alike packages | 0.43 (0.39) | 0.50 (0.35) | 0.48 (0.63) |
| Web app: groups alike folders | 0.00 (0.00) | 0.00 (0.00) | 0.01 (0.01) |
| Server: files that are steady | 91% (85%) | 92% (88%) | 98% (93%) |
| Web app: files that are steady | 82% (88%) | 88% (88%) | 85% (84%) |
| Groups, and how many of them are settled | 31, 25 (64, 46) | 43, 36 (71, 58) | 46, 37 (73, 50) |

- **Taking the one run most like the others was worse.** It could choose the unlikely side: Flow's deep dive stood with
  the reports in 34% of the runs and was drawn there. What most runs agree on leaves 82% to 98% of the files steady with
  the larger groups, against 65% to 89% before.
- **Joining by single ties chains.** Sets joined wherever any two of them agree grew into groups of 266 to 403 files, so
  the average over all of both sets decides.
- **The names were read, all of the larger groups and all of the smaller.** Most say what the group is about ("deep dive,
  filter", "days off, budgets", "sso"). A third of the smaller groups has no common word, most of them of one or two files,
  and up to five names of a project appear twice, often once for the server and once for the web app.

All three projects are by one author and built alike, so this says nothing yet of other code.

## 5. Cohesion (planned)

Whether the parts of a container belong together.

**Unrelated parts (tried, held back).** The idea: a type or a file whose members fall into two or more groups that have
nothing to do with one another holds separate responsibilities. It was built and measured on Toadie `3489ed58`, Flow
`ca883a2b` and Lettuce `57b7c95b`, and left out, because too few findings were worth a reader's time. Nothing looks for
parts, stores them or shows them, and the columns made for them in `element_measures` stay empty. Looking cost no visible
indexing time. The numbers were taken before a getter written on the line of its property was read as the property's.

The rule that was tried:

- A member is a declaration directly inside the type or the file. What sets a type up is no member (`sets_up`:
  constructors and initialisers), since it touches everything.
- Two members are linked by any dependency between them or what is inside them, in either direction, candidates
  included. So a method that calls its own type's written getter is linked to that field. What a member says about what holds it links nothing.
- A part is a linked group of three members or more, and two parts or more are a finding.

| Variant | Types with parts | Files with parts |
|---|---|---|
| Shared properties alone, Toadie's larger classes (an early experiment) | 75 of 90 | not tried |
| Calls and shared properties, parts of three or more, Toadie (an early experiment) | 2 of 90 | 14 of 115 with four or more top-level functions |
| Any dependency, parts of three or more, all code | 75 of 5,383 | 84 of 2,020 |
| The same, in code written by hand outside tests | 14 of 3,609 | 78 of 1,006 |
| And each part holds a function | 12 of 3,609 | 53 of 1,006 |

Read against the sources, all 14 product types of the fourth row and 20 of the 53 files of the last:

| Read | Worth a reader's time | In doubt | Not worth it |
|---|---|---|---|
| 14 types | 2: two registries in one; a rate limit for a log beside counters | 5 | 7 |
| 20 files | 4: two separate read sides; an outcome mapper beside argument decoding; two files of one report's separate queries | 4 | 12 |

What made findings useless:

- **Settings and maps held side by side on purpose:** an issuer beside the allowed email domains, one map by email and
  one by login, the lookups of a batch, a span of time as dates and as milliseconds, a store beside its table definitions.
- **Stores that only forward:** large ones split along reading, writing and purging. True, and built so.
- **Sibling endpoints in one file:** the same steps for sprints and for epics, both called by the same routes.
- **Two directions of one thing:** building a request and reading its answer.
- **Small files of small helpers,** and a shape with its checks, which stand together by habit.
- **What joins two groups lies outside:** two functions that the same caller always uses together share nothing inside.
- **Test code:** tests of one class use different helpers by design, and 61 of the 75 types found were test classes.

Asking that the groups be used by different code outside does not repair this by itself: in all four good file findings
the groups have callers in common. The next thing to try is in `BACKLOG.md`.

- Structure and co-change stay separate here too. The useful case is where they disagree.
- **Split edits:** two parts of a file or type that both change, but hardly ever in the same commit or pull request over
  months. This is the evidence from history that unrelated parts lacked: calls and shared properties alone gave too many
  false findings. It needs the changes of each function, and enough of them on both sides, since two parts that seldom
  change also never change together.
- The share of dependencies that stay inside a package mostly follows its size (0.71), so it is only shown relative to
  size. Shared helpers and facades score low by nature.
- High cohesion is not proof of good design.

## 6. Knowledge (planned)

Who knows which part of the code, and where that knowledge is thin.

- Evidence is authorship and, with the optional GitHub source, review. It fades with time.
- **Bus factor:** the smallest number of people whose absence would leave an area without anyone who knows it.
- Commits that carry no knowledge are discounted: formatting, mass renames, dependency updates, generated code.
  Commits written with an AI assistant are weaker evidence that the human author knows the code.
- **Gone quiet:** the share of that knowledge held by people without a commit in the repository for some months. An area
  where it is high has authors on paper only. Someone may have left or work elsewhere; Git does not say which.
- **One person is one person:** `.mailmap`, several emails and co-author lines are merged before anything is counted,
  and bots are kept apart. Three identities of one author would otherwise look like three people who know the code.
- **One reviewer only:** an area whose reviews all come from the same person is thin in the same way as one with a
  single author. It is a fact about the area, not a load to compare people by.
- The subject is coverage, not performance. No leaderboards, no counts per person.

## Principles

- **No single score.** Separate signals are shown side by side, and every ranking says why an item is where it is.
- **A finding is a question, not a verdict.** False alarms were common in every experiment.
- **Every number opens into its evidence:** the lines, commits or dependencies behind it.
- **Of the history, facts and interpretation are stored apart.** What Git says is kept as it is. What it means is in
  tables of its own with the version of its rules, and is worked out again when that rises. So is what is measured on
  one revision, such as complexity.
- **A limit taken from elsewhere is a guess** until it was tried on real projects.

## Left out, and why

| Idea | Reason |
|---|---|
| Data flow inside functions, splitting a function by its outputs | Needs far more than syntax. Proposed for later. |
| Runtime coupling between services | Needs traces. Toadie works at that level. |
| Hotfix rate of a team or project, review time, time to first pull request | They measure the process or people, not code. The share of fixes in one piece of code is planned (section 3). |
| Judging whether comments explain a decision | Static analysis cannot tell. |
| Concentration indexes for ownership (HHI) | One number that hides who. |
| One risk score, such as change frequency times complexity times fixes | It hides which part made it high, and depends on how each was scaled. The parts are shown side by side. |
| How fast one person repairs what another wrote, who edits the same code as whom | They measure people and how they get along. What they hint at, unclear code that needs repairs, shows as a share of fixes. |
| How many teams change a piece of code | Git knows no teams. Parallel work shows the same friction without them. A reader may still ask what a group of people they name does not know (`BACKLOG.md` "Knowledge maps"). |
