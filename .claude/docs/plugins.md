# Plugins

Everything Aleph knows about a platform, a language or a framework is in its plugin. The core
(`server/pkg/aleph/core`) names none of them, and neither do the worker, the query language (`pkg/aleph/query`) and the
two files that only put platforms together and say what one must answer (`plugins/join.blood`,
`plugins/toolbox.blood`): `server/scripts/check-core-neutral.sh`, part of `make lint`, fails when one of these does.
Tests outside the core may.

**Built**: the vocabulary and the rules that check it, the reader of the syntax stream, two platforms, four languages and
six frameworks. Everything under "Planned" is a design, not code.

## Roles

| Role | What it does | Builds on | Syntax contract |
|---|---|---|---|
| `Platform` | Owns modules, namespaces and name resolution for the languages on it | Nothing: it is the root | None |
| `Language` | Reads the syntax trees of its files | Platforms only, or nothing when it is its own root | Required |
| `Framework` | Derives elements and dependencies from what the languages found, never from their trees | At least one language, directly or through a framework | None |

A language or a platform ends in one root; a framework may span several. Only a language claims files.

Shipped: the platforms `jvm` and `ecma`, the languages `java` and `kotlin` on the first, and `typescript`, which is
JavaScript too, on the second. `appsettings`, on `jvm`, reads the settings files of Spring and Quarkus: data, not code.
The frameworks `spring` and `microprofile` (which Quarkus reads its settings with), on `java`, `kotlin` and
`appsettings`, tell which code reads which setting. `spring` and `jakarta`, on `java` and `kotlin`, tell which endpoints
the code serves, and `jakarta` which tables its classes are mapped to and which relations join them. `exposed`, on
`kotlin`, tells the tables of Exposed, and `jakarta`, `spring` and `jdbc`, on `java` and `kotlin`, which tables the
queries that are written as text read and write. `jakarta` tells the same of what an `EntityManager` is handed, and
`spring` and `quarkus` of repositories, Spring Data's and Panache's. `ktor`, on `kotlin`, tells the endpoints of
Ktor's routes, also where their paths are put together from several files.
Rust, and Spring as it is planned to be, exist as test data in `server/pkg/aleph/plugins`, so that the
vocabulary is not fitted to the languages shipped.

## The declaration

`aleph.core.Plugin` is data:

| Field | Meaning |
|---|---|
| `id` | The prefix of every kind the plugin declares |
| `role` | See above |
| `version` | Starts at 1. Raise it whenever the plugin would find something else in the same code |
| `builds_on` | The plugins it needs |
| `file_extensions` | The files it reads |
| `file_names` | Where it claims files by name: the names, without the extension, that it takes among those with its extensions. A name ending in `*` stands for every longer one that starts so. Empty, it takes all |
| `data_only` | Its files are data and no code: they name nothing, and nothing yet follows who uses what they declare (below) |
| `element_kinds` | `id`, `category`, `at_top`, `external`, `part_of_module`, `contained_in`, `sets_up`, `table`, which marks a kind whose elements are tables of a database, and `serves`, which marks a kind of endpoints ([Endpoints](#what-serves-an-endpoint)) |
| `dependency_kinds` | `id`, `category` and `table_use` ([Tables](#what-a-dependency-does-to-a-table)). A language that declares none says that the names of its files are not read (below) |
| `syntax` | The parser tool, the stream format and its version |
| `syntax.dialects` | For a language that needs more than one grammar: for each its name, parser tool, file extensions and change words |
| `flow_roles` | For a language, the roles its constructs of a flow take. With none, its code is not measured |
| `syntax.changes` | Which nodes are comments, imports, names and declarations, and whose text counts as written. The core compares two versions of a file with it. With none, its changes are not compared. `declaring` names the leaves that can be what a node declares, for a grammar that writes a type before a name with a leaf of its own; empty, every name can |
| `lock_files` | The names of files that a package manager writes, or what their names end in when it starts with a dot |
| `asked_calls` | For a framework: names of calls, as written, whose first argument it needs ("What is asked for") |
| `asked_annotations` | For a framework: full names of annotation types whose long texts it needs |
| `typed_calls` | For a framework: full names of members from outside, of which it needs the type of the first argument |
| `receiver_calls` | For a framework: full names of functions from outside that are added to a type, of which it needs the type of what receives the call |

**Grammars.** A language reads each file through one grammar, and each grammar has a parser tool of its own. Without
`syntax.dialects` there is one, named by the plugin's id, with the contract's `tool` and `changes`. With dialects those two
say nothing: each dialect names its grammar (the language of its tool's `H` line), its tool, its part of the plugin's
extensions and its own change words. `aleph.core.source_readers` lists what every plugin reads with, and
`aleph.core.reader_for` picks the reader of a path, by the longest extension it ends in among the readers that take a
file of its name. A plugin whose tool names another language than the plugin's id declares a dialect, though it has one.

**Files of data.** A plugin that sets `data_only` declares no dependency kind, as a language whose names are not read
does, but the two mean opposite things. There is nothing to read in data, so nothing of it was left unread:

- `files.references_read` is true for its files, so no page says that their dependencies were not read, and the worker
  does not read them a second time.
- An element that holds only data depends on nothing: its `fan_out` is 0. Who uses it is followed only in part, by the
  frameworks: `fan_in` is there where something was found to use it and is NULL otherwise, and the API then gives
  `fanOut` without `fanIn`, from which the web app says "none found" where a count of 0 would read as "nothing uses
  it". This holds for a package or module that holds only data too.
- Its history is that of whole files. A pair of it with code that changes with it is told where a read was found between
  them, and "cannot be told" where none was.
- A data file that is no test makes no product code of a module whose code is all test code.
- The JVM platform puts such a file under `src/<name>/resources` into the source set `<name>`.

The worker runs one tool for each grammar and stores its version as `parser.<grammar>`. It gives the grammar's name to
`open`, `read` and `declared_in`, and a language keeps one symbol table for each. The kinds, the elements and their keys
are the plugin's, whichever grammar read the file.

Two versions of a file are compared by the symbols of a grammar, which two grammars number differently. So both sides of
a change are read by the grammar of the path the change has, also when the file moved from a name that another grammar
takes. A declaration that moved between two files of different grammars is not found again by its code.

A plugin keeps its own words in the kind ids, and each kind has exactly one category. Views and metrics that work for
every language read the category; filters and rules can use the exact kind. A kind id is meant to be permanent once an
index can store it.

## Element categories

| Category | What it is | Can be directly inside |
|---|---|---|
| `Module` | A unit of build or deployment | `Module` |
| `Namespace` | A named group of declarations | `Module`, `Namespace`, `File`, `Callable` |
| `File` | A source or configuration file | `Module`, `Namespace` |
| `Type` | A type | `Namespace`, `File`, `Type`, `Extension`, `Callable`, `Value` |
| `Extension` | A block that adds members to a type declared elsewhere | `Namespace`, `File`, `Type`, `Callable`, `Value` |
| `Callable` | Something that can be called | `Namespace`, `File`, `Type`, `Extension`, `Callable`, `Value` |
| `Value` | Something that can be read | `Namespace`, `File`, `Type`, `Extension`, `Callable`, `Value` |

Containment is the place of declaration and is the only tree. The categories have no fixed order: a namespace can be a
block inside a file. Only a module kind may set `at_top`, and an empty `contained_in` then means "only at the top".

One exception, for code outside the repository: an external module may hold external types, callables and values
directly. What an npm package offers has no namespace between, and which file of the package has it nobody said.

Two more things an element kind says:

- **`external`**: declared outside the repository. Such a kind sits only at the top or in another external kind.
  Neutral counts take only non-external elements of languages and platforms, so a framework's beans and endpoints are
  never counted as fields or methods.
- **`part_of_module`**: a module kind that only splits the module around it. The module level looks past it
  ([model.md](model.md)).

## Dependency categories

| Category | The source |
|---|---|
| `Import` | names the target so that it can use it; the use is a separate dependency |
| `Inheritance` | takes over the target's implementation |
| `Realization` | promises the target's contract |
| `Extension` | adds members or behaviour to the target from outside |
| `TypeUse` | mentions the target as a type: a member, a parameter, a result, a bound |
| `Call` | invokes the target or refers to it as a callable |
| `Access` | reads or writes the target value |
| `Annotation` | is annotated with the target |
| `Wiring` | is connected to the target by a framework at run time; no name in the code says so |

`Call` covers more than a call: creating an object and naming a function without running it are in it too. A view
labels it by the whole definition, not as "calls" only.

Membership from outside is an `Extension` dependency, never a second parent.

## What a dependency does to a table

An element kind with `table` is a table of a database: `exposed.table` and `jakarta.table`. A dependency kind whose
target is such a table says in `table_use` what it does to it. A category cannot say it: a read of a setting is `Access`
to a value too, and injection is `Wiring`.

| `table_use` | The source | Category | Shipped kinds |
|---|---|---|---|
| `Reads` | reads rows of the table | `Access` | `reads_table` of `exposed`, `jakarta`, `spring`, `jdbc` and `quarkus` |
| `Writes` | changes rows of the table | `Access` | `writes_table` of the same five |
| `RefersTo` | a relation: refers to the table from another one | `Wiring` | `exposed.joins`, `jakarta.joins` |

The API reads both marks when it is asked (`getTables`, `getTableUses`), so nothing of them is stored: a revision that
is already indexed answers by them, and no plugin version changes.

## What serves an endpoint

An element kind with `serves` is an endpoint: `spring.endpoint`, `jakarta.endpoint` and `ktor.endpoint`. The value says
what runs when a request comes, which is where a way from the endpoint starts.

| `serves` | What serves the endpoint | Shipped kinds |
|---|---|---|
| `Holder` | the callable that it sits in, with all that it does | `spring.endpoint`, `jakarta.endpoint` |
| `OwnLines` | only what is written on the endpoint's own lines in that callable: one function has many routes | `ktor.endpoint` |

An element of such a kind is named `<method> <path>`, with one space between them, and `aleph.core.endpoint_words`
splits it for the API, so that no client reads a name. The API says which kinds are
endpoints (`listKinds`); the worker reads the mark when it follows the endpoints to the tables, so a new plugin with
endpoints needs no other code there.

## Naming kinds

- An id is the plugin's id, a dot and a word in lower case with underscores.
- An element kind takes the language's own name for the declaration (`function`, `method`, `enum_constant`, `struct`).
  A unit that a build tool defines names the tool (`gradle_module`, `cargo_package`).
- A dependency kind names the relation, so that "source, word, target" reads: `imports`, `implements`,
  `annotated_with`, `publishes_to`. A type written at one place is `<place>_type`, with the plugin's word for the place
  (`property_type`, `field_type`, `parameter_type`, `return_type`, `bound_type`). A relation that holds in one manner or
  for one sort of target adds it (`implements_by_delegation`, `extends_interface`, `references_callable`).
- One idea has one word in every plugin, even where the keyword differs: `instantiates`, not `constructs`; `imports`,
  not `uses`. A plugin gets its own word only for a relation the others do not have (`permits`, `invokes_macro`).

`validate` checks one part of this. A dependency word has one category in every plugin. An element word has one among
plugins that share a root, so `java.module` and `rust.module` may differ. The rest is for review.

## What is checked

`aleph.core.validate` runs when the API and the worker start, and they refuse to start on any finding:

- Plugin ids and kind ids are unique, and a kind id starts with its plugin's id.
- A version is at least 1.
- No two plugins claim one file extension, and only a language claims any. That is so even where their `file_names`
  differ: two plugins cannot share `.properties`.
- A plugin with `file_names` claims an extension, and no name is empty or has a `*` anywhere but at its end.
- A plugin with `data_only` declares no dependency kind, no construct of a flow and no words to compare versions by.
- With dialects, a dialect takes only extensions its plugin claims, and each of those has exactly one dialect. No two
  readers of any plugins share a tool or a grammar name.
- A word for a kind has one category, within the limits above.
- A language has a syntax contract; a platform and a framework have none. Only a language reports constructs of a flow.
- A platform builds on nothing. A language builds directly on platforms only. A framework has a language among the
  plugins it builds on.
- `builds_on` names known plugins and has no cycle. A language or a platform ends in one root.
- A language finds a `File` kind and a `Module` kind in itself or in what it builds on.
- `contained_in` names only kinds of the plugin or of plugins it builds on, directly or through others.
- A kind of tables is a `Value`, is not external and does not sit at the top. `Reads` and `Writes` are only on a
  dependency of `Access`, `RefersTo` only on one of `Wiring`, and a dependency with a use of a table needs a kind of
  tables among the plugins.
- A kind of endpoints is a `Callable`, is not external and does not sit at the top, and only callables hold it.
- The categories fit the table above. Only a module kind sits at the top or is part of a module, and an external kind
  sits in nothing but external kinds. An external module may hold external declarations directly.
- Following containers from any kind reaches one that can sit at the top.

`server/pkg/aleph/plugins/conformance_tests.blood` runs the same rules over the shipped plugins and, together with them,
the Rust and Spring fixtures. It also requires that every category has some plugin's construct.

## From files to elements

A language reads one file at a time and says what it declares: `aleph.core.FileFacts`. Its platform puts the files of a
revision together: `aleph.core.Element`. A language without a platform does both.

| Step | Function | Owner |
|---|---|---|
| Stream to trees | `aleph.core.SyntaxReader` ([syntax-format.md](syntax-format.md)) | Core |
| One tree to facts | `aleph.lang.kotlin.extract(symbols, path, source, tree)` | Language |
| Facts to the part the whole revision needs | `aleph.core.outline` | Core |
| Settings and build files to modules and source sets | `aleph.lang.jvm.layout` | Platform |
| Facts of all files to elements | `aleph.lang.jvm.assemble` | Platform |
| Elements and outlines to a symbol table | `aleph.lang.jvm.Resolver.build` | Platform |
| The references of one file to outcomes and links | `aleph.lang.jvm.Resolver.resolve` | Platform |
| Links to stored rows, and what proves them | `aleph.core.dependencies`, `unresolved`, `Checker` | Core |
| Keys of declarations and of a framework's elements | `aleph.core.declaration_keys`, `framework_key` | Core |
| Faults of a plugin | `aleph.core.check_file`, `check_revision` | Core |
| An element at a level | `aleph.core.Levels` ([model.md](model.md)) | Core |
| Sums at the levels, weights, fan-in, fan-out and totals of a revision | `aleph.core.Rollup` ([model.md](model.md)) | Core |
| Constructs to scores, their sums and their spread | `aleph.core.flow_scores`, `Rollup.add_flow` | Core |

### `FileFacts`

The path, the file's element kind, the declared namespace (empty for none), the imports, the exports, the declarations, what
resolving names needs, the references, what annotations, supertypes and calls that a framework asked for are given, the
constructs of its flow, the number of lines, the origin of the whole file and its **read status**.

A file that was not read (`timeout`, `too_deep`, `too_large`, `too_many_nodes`, `failed`) has no declarations, and
so does a file that declares nothing. The status tells them apart, on the facts and on the file's element (`read`), and
`errors` says that some text was not understood.
`not_understood` counts the lines that the language itself did not take, where the tool had nothing against them. History never reads a file that was not read as everything deleted.

A **declaration** has a kind, the declaration around it (an earlier one, or the file), a name (empty when anonymous), a
signature (type parameters and their bounds, receiver, context parameters, parameters with type, default and variadic,
result), its form (ordinary, constructor or initializer), a discriminator where two declarations can have one head (the
trait of a Rust `impl`, the supertypes of an anonymous object), the language's own modifier words, the neutral
properties, an origin and its lines. Types are the text written, without comments and annotations,
with one spacing, so that reformatting changes nothing. A declaration is put under the nearest one around it whose kind
can hold its kind: broken text can write one where the language allows none.

An **export** is a name the file offers to others where the language has such a list: the name, and the declaration it is,
the import it hands on, or neither. An **import** says with `binds` whether it brings a name into the file; `export .. from`
does not. With `is_static` it brings members of a type, not the type. A language whose files see each other's names by
their package leaves the exports empty.

A **reference** is a name that may become a dependency; see "From names to dependencies".

Every text from the repository is bounded: a long one is cut and ends in `~` and 128 bits of a digest of the whole
(`aleph.core.bounded`). U+0000, which no database takes, becomes U+FFFD (`aleph.core.readable`).

### Constructs of a flow

A language reports what makes its code harder to follow, and decides nothing about what that costs. An
`aleph.core.Construct` has the innermost declaration around it (none for the file), the construct of that declaration
which **runs** it, a role and a line. The list is in document order, so a construct comes after the one that runs it.
What a construct tests, such as the condition of a branch, is not code that it runs: it stands where the construct does.
A plugin declares the roles it reports (`flow_roles`), and `check_file` holds its facts to them.

Each role has a number that stored revisions hold (`aleph.core.flow_code`). A plugin gives a `Case` only with its
`Switch`, and a `FurtherOperator` only with its `Operator`, under the same declaration: nothing is kept for an element
whose constructs add no point, so what they alone would add to the cyclomatic figure would be lost.

| Role | Says |
|---|---|
| `Branch` | Runs its code under a condition |
| `Alternative` | A further condition of the same branch; it stands where the branch does |
| `Otherwise` | What the branch runs when no condition held; it stands where the branch does |
| `Switch` | Picks one of several cases |
| `Case` | One of them; what runs when none fits is no case |
| `Loop` | Repeats its code |
| `Handler` | Takes over when something failed |
| `Jump` | Leaves or restarts a loop that is named |
| `Operator`, `FurtherOperator` | The first of a run of one logical operator, read from left to right, and the same again |
| `PassedFunction` | A function written in place, whose code stays with the declaration around it |

A kind whose code sets a type up says so (`sets_up`: `kotlin.constructor`, `kotlin.initializer`), and its callables
are left out of the spread of scores.

What they cost is in [model.md](model.md) "Complexity". A plugin's own walker finds them, because an `else if`, a run
of operators and the entries of a `switch` need the context around a node, which a table from node types cannot say.

### Neutral properties

A property says the same in every language; none means that the question does not apply or is not answered.

| Property | On | Values |
|---|---|---|
| `visibility` | types, callables, values | Public, Module, Namespace, Subtypes, Private |
| `abstractness` | types, callables, values | Abstract, Open, Final |
| `is_static` | callables, values | Whether it needs no instance |
| `is_mutable` | values | |
| `origin` | every element | Written, Generated, Synthesized |
| `is_test` | every element | From its source set and path; everything inside a test container is test |

How Kotlin answers:

- Visibility as written; otherwise public. An `override` that writes none has that of what it replaces, so the answer
  is none. `internal` is Module, `protected` Subtypes. What is declared directly in a
  function, lambda, initializer or accessor is Private, and so is an anonymous object; the members of such a class are
  as written. The constructor of an enum class is Private, of a sealed class Subtypes.
- An interface, an `abstract` and a `sealed` class are Abstract. A member of an interface without a body is Abstract,
  with one Open. An `override` is Open in an open or abstract class unless `final`. A type alias, a constructor, an
  initializer and an enum entry have none.
- Static: top-level declarations, members of an object or companion object, enum entries. Members of a class are not,
  and local declarations are not.
- `var` is mutable, `val` is not.
- Generated: a comment before everything else that says `@generated`, `Code generated` or `DO NOT EDIT`, an annotation
  of the declaration or the file named `Generated`, or a `generated` directory in the path. What is inside a generated element is generated.

### Layout

No Gradle and no Maven is run. A module is every project that `settings.gradle(.kts)` includes, every directory with a
build file and every directory with a `pom.xml`; modules nest by directory. A directory is one module: where both tools
build it, it is a `jvm.gradle_module` with its Gradle name, and a directory with a pom alone is a `jvm.maven_module`.
What a settings file computes, and what it changes in ways that are not read (`includeFlat`, `settings.include`, lists,
`apply from`), is listed as unread with its file and line. At most 4,000 projects of one file and 32 parts of one project
path are taken. Everything unread is counted; the list holds at most 100 lines of one pom and 1,000 entries in all, the
last of which then says how many more there are.

A Maven module is named by its own `project/artifactId`, never its parent's, and by its directory when there is none or
the pom is too large to be read. An `artifactId` or `<module>` that needs a property, uses an entity other than the five
predefined and the numbered ones, or holds a character that cannot be seen or that reorders text is unread, and so is an
`artifactId` over 256 bytes. Nothing is inherited from a parent pom. `<modules>`, those of every profile included, only
serve to report, since every pom makes its module by itself: unread is a module that is absolute, leaves the repository,
names a directory without a pom, or names a project file other than `pom.xml` (the file is not read and makes no
module). A `sourceDirectory` outside `src/<name>/java` or `src/<name>/kotlin` is unread too, and so is a
`testSourceDirectory` outside the `java` or `kotlin` of a test set; `${basedir}` and `${project.basedir}` at the start of
either are understood. A pom that declares a document type, nests more than 64 elements or is not a whole `<project>`
document is not read at all. A value over 1,024 bytes is unread, and at most 4,000 modules of one pom are taken.

A source set is `src/<name>/kotlin` or `src/<name>/java` of a module. `test`, `it`, `*Test`, `*Tests`, `*-test` and
`test` before a capital (`testFixtures`) are test sets, and everything under `src/<test set>/` is test code. `src/it`
counts as one only where `java`, `kotlin`, `groovy` or `resources` follows, since `it` also starts a package. A file of
data (`data_only`) under `src/<name>/resources` belongs to the set `<name>` too: it is on that set's class path. Code
under `resources` does not. Other files
of a module are its loose sources, and a file outside every module is in loose sources at the top. Whether a loose file
is test code is unknown: it counts as production code, and the assembly says how many there are. Build files, settings
files and poms inside sources or resources are data, and so is every pom below `src/it/`, where Maven's invoker plugin
keeps its projects.

**The `ecma` platform** runs no package manager either. A package is a directory with a `package.json` that has a source
file somewhere below it, outside `node_modules`; a package inside another is held by it. Every directory with a source file
is a namespace of the nearest package, named by its path from the package: they are not nested in each other. Files under
no package are in loose sources. Code is test code in a folder named `test`, `tests`, `__tests__`, `__mocks__`, `e2e`,
`cypress` or `playwright`, and in a file with `.test.` or `.spec.` in its name. It is generated in a folder named
`generated` or `__generated__`, and in a file whose first comment says so.

### Stable keys

History follows an element by its key, so a key is built from what the repository writes, by one rule for every language
(`aleph.core`, `keys.blood`). **A declaration is identified by its file and a local key.** The local key starts after the
file: it names what holds the declaration inside the file, and the declaration. Containers have keys of their own. In a
part of a key, `%`, `|`, `#`, `~` and `^` are written `%25`, `%7C`, `%23`, `%7E` and `%5E`.

| Element | Key | Unique in |
|---|---|---|
| module | `<platform>.module:<directory>` (the root: `jvm.module:`) | the revision |
| source set | `<platform>.set:<module directory>/src/<name>` | the revision |
| loose sources | `<platform>.loose:<module directory>` | the revision |
| package | `<platform>.package:<source set key>\|<package>` | the revision |
| file | `file:<path>` | the revision |
| declaration | `<key of the declaration around it>\|<segment>`, or the segment alone | its file |
| framework element | `@<kind>:<name>`, after `<key of the declaration>\|` when it is in one | as its file |

A container key starts with its platform, so that the root of a Gradle build and the root of a Cargo workspace stay two
elements. Elements from outside do the same (`jvm.external-package:…`).

**A framework gives `framework_key` the path of an element that is itself a file**, never its name: two
`application.properties` are two elements. For anything else the name is what tells it from the others in its file.

A segment is `<sort>:<receiver.><name>`, for a callable with `(<parameter types>)`, then `^<discriminator>`.

- The **sort** is `type`, `extension`, `callable` or `value`, after the category: a class that becomes an interface stays
  itself. Constructors and initializers have sorts of their own, `constructor:(…)` and `initializer:`, which no name can
  produce: `fun init()` is `callable:init()`.
- **Overloads** differ by the parameter types as written, with `...` after a variadic one. A return type, a modifier or a
  default does not count. Where two segments are still alike, **bounds** (`<T:Number>`) and **context parameters**
  (`{Logger}`) are added.
- **Extension functions and properties** carry the receiver type before the name.
- **Local and anonymous declarations** are keyed under the declaration around them; a lambda is no element. An anonymous
  object has its supertypes as discriminator. When a segment still occurs twice under one holder, the later ones get
  `#2`, `#3` in document order, so adding one before them renumbers them.
- **Two files declaring one name** stay apart, because the file is part of the identity. That includes private top-level
  declarations and **`expect` and `actual`**, which are two elements; the link between them is not stored.
- Neither the package nor the source set is part of it, so a change to how the layout is read does not change it.
- A segment over 300 bytes and a key over 700 bytes are cut and end in a digest. No two keys of one file are alike,
  whatever a plugin reports.

**What the API does with them.** An element's id is new in every revision, its key is not, so `ElementDetail` gives
`key` and, for what is written in a file, `fileKey`, the key of that file. `locateElement` finds the element with them in
any revision. The two are what `uq_elements_identity` holds unique: a key without a file is looked for among modules,
namespaces, files and what is outside the repository. A plugin that forms a key differently also breaks the addresses
people kept.

**What history does with them.** The changes of a commit are stored by path and local key, so a renamed file changes one
key, its own. A declaration that moved or was renamed is a new element, and its history is followed to it by its code
(`core/lineage.blood`). The elements of a revision find their history by their keys: a plugin that forms a key differently
raises `HISTORY_RULES` (`readings.blood`), or they find none.

A **qualified name** is for people and need not be unique: the Gradle project path of a module (its name for the root),
`<module>/<set>`, the package (`(default)` for none, `(not read)` for the files that were not read), the path of a file, and for a declaration the package and the
names of what holds it (`<anonymous>` for one without). A receiver is not part of it.

### Numbering

The elements of the repository are numbered from 0 **in pre-order**, a framework's among them: what is inside an
element is the elements right after it, up to its last one, which the database reads as one range of ids.
`check_revision` refuses anything else. Elements from outside follow all of them and are inside no range, and neither is
what a framework puts in one. `size` counts no element of a framework, so it is not the length of the range.

### A framework and the numbering

Frameworks derive elements (endpoints, tables) in steps 1 and 3 of the table below, and dependencies (reads of settings,
injections) in step 7: `Toolbox.prepare` takes the elements once they are numbered, and `Toolbox.derive` is called for each file in pass 2,
after its names are resolved. It is given the file's `FileFacts` and its resolution. What the table says of
beans and calls is planned. All of it rests on one rule: **a platform's ids are its own**. Its resolver links by the
numbers it was built over, and the join (`plugins/join.blood`) translates every link into the revision's numbers. So
the numbering may move without any platform noticing.

The join of the platforms has two halves, so that files can be read between them: `start` assembles and links every
platform, which can then say what names mean, and `Joining.finish` does steps 3 to 4. Between them the files with a
path that a constant gives are read again (step 2b).

**Every element of a framework exists before the numbering; its dependencies come after it.**

| Step | What happens | Spring |
|---|---|---|
| 1. Pass 1, per file | `Toolbox.leads`: the framework reads the `FileFacts`, what annotations, supertypes and calls are given still there, and gives a `Lead` for each element it would make: the declaration, kind, name, line, evidence, and the annotations or the supertype it needs, each as written with the full names that will do. A lead has no name where the framework knows there is an element and cannot read what it is called, and says `unless_above` where a type above its declaration may have the element already. A name that passes through a class of the repository takes two leads: the class's says which place of its constructor it `takes`, the declaration's below what it has `handed` up | `GET /orders` on a method with `@GetMapping`, if that and the class's `@RestController` are Spring's; the table of a class with `@Entity`, if that is Jakarta's |
| 1b. In the same pass | `Toolbox.offers`: the framework gives an `Offer` for each declaration that provides an object: the annotations that make it one, those that are only told of it, and its names | A class with `@Service`, a method with `@Bean` |
| 2. Per platform | `assemble`, then `link` | |
| 1c. In the same pass | A lead that says what a declaration is `called` makes no element: the join keeps it where every need certainly holds, and `Toolbox.prepare` gets the element and the name (`aleph.core.Called`). The name is in no element and no row | A class with `@Entity`, as a query of JPQL names it, also one with no table of its own |
| 2b. Constants of paths | A lead whose path is written with a name says that it is `open`. Its file is read again in full, the platform says which declaration each name in a followed value means (`Resolver.exactly`), and the files that declare those are read for their constants, in at most `MAX_CONSTANT_ROUNDS` rounds. A file that a framework follows calls in (`followed_calls`) is read again in the same way, also with no name to look up: there the platform says what each reference that the framework wants certainly means (`Resolver.means`), and the framework makes the leads again with that (`Toolbox.follow`). Of each constant only its parts are held (texts, and the constants of other files that it names), and the texts are put together after the last round (`HeldTexts.put_together`), so no text depends on the order of the files; then the leads of the first files are made again with them (`Joining.again`, `take`, `turn`). With no open lead no file is read. A file that is read again also says what it hands on to the paths of other files ([Paths handed on](#paths-handed-on)) | `GET /api/orders` for `@GetMapping(Paths.ORDERS)` |
| 3. Elements | The join asks the platform for the `meaning` of each name a lead needs, and makes the element only where every one is certainly the annotation meant and the lead has a name. For a lead that says `unless_above` it asks for the `types_of` its declaration, once every file has been asked, and makes none where one of the types above holds a lead of the same kind, or may. A lead that `takes` makes no element. For one with `handed` it asks for the `types_of` too, and names the element by what stands at the place that the class right above takes; with no such class there is none | An endpoint under each handler; a table under each mapped class |
| 3b. What is provided | The join keeps an offer whose annotations may be the framework's, sure or not, and asks the platform for its `types_of`: the type of the class or the value, and all above it. `Toolbox.prepare` gets them all, so every provider of the repository is known before the first row is written | `@Bean Clock clock()` provides `Clock` and what `Clock` extends |
| 4. Numbering | `Assembly.add_inside` puts each element after all that its holder contains, and `Moved` says where every other one went. The join translates a platform's links by it | |
| 5. `check_revision`, elements stored | | |
| 6. Pass 2, per file | References resolved and translated; elements from outside follow all others | |
| 7. Dependencies | `Toolbox.derive` from the resolved names, in the revision's numbers | `spring.injects` from what is given an object to what provides it; `spring.reads_setting`; `jakarta.joins` from a relation to the table of the other class; `exposed.joins` from a column that refers to another table; `exposed.reads_table` and `exposed.writes_table` from a statement; the same words of `jakarta`, `spring` and `jdbc` from a query |

Fan-in and fan-out ([model.md](model.md)) count a counterpart of a declaration or a member once for each call that gives
`Rollup` rows of the source. A framework's rows therefore have to come in one call with the other rows of their source's
file, or a pair that both the code and the framework join is counted twice.

- **Nothing is renumbered after a row is written**, and no room is left in the numbering: ids stay dense.
- What only pass 2 would reveal is missed, not inserted later. So an annotation of the repository that carries one of
  the framework's makes no element today. A constant given as a path is read before the numbering, by step 2b.
- One exception: an element inside an element from outside (a bean that a library declares) has no range to be in. It
  may be added with the outside ones, at any time.
- A resolver never links to a framework's element, because no name in the code means one. So a platform's numbers need
  no place for them.
- **What it costs:** a lead is some short texts kept from pass 1 to the join, and a translated link is a binary search
  among the places where elements were put.
- A lead whose annotation may mean something else is left out, and one note of the revision says how many were. Two
  more notes say how many had no name, and how many a type above had already.
- **What `unless_above` rests on.** `types_of` lists the declaration itself and each type above it that is the
  repository's. It does not list a supertype that could be one of several, such as one of two classes of one full name
  in two modules, and nothing says that it left one out: such an element is then made.
- **What an annotation is given** is in `FileFacts.annotations` for Java and Kotlin: for each value its name and, per
  item, a literal text, a written name such as a constant's or an enum's, or nothing. At most 32 annotations on one
  declaration (those of a function's parameters count to the function): the ones past 32 are not told, and nothing
  says so. 16 values each, 16 items each and 256 bytes of text each; what is over says that it was cut. A Java text
  block, a text put together and `true` are read only of an annotation that is asked for ("What is asked for"). Like
  the references they are dropped after the file is linked, and are in no table.
- **What the constructor of a supertype is handed** (`: Table("name")`) is in `FileFacts.handed`, for Kotlin: the same
  node of the tree as an annotation, read the same way, within the same bounds and dropped at the same time.
- **What is asked for.** A framework names in its manifest the calls (`asked_calls`) and annotation types
  (`asked_annotations`) whose texts it needs. The registry hands all of them to the readers of Java and Kotlin at
  `open` (`aleph.core.TextAsks`); the core and the languages name no framework. `jakarta`, `spring` and `jdbc` ask, for
  the calls and the annotation of "Queries written as text", and `quarkus` for what Panache is given. `exposed` asks
  for `exec` and for texts by the words in them (`asked_words`), and only in a repository that has a table of Exposed.
  - `FileFacts.passed` has, for each call of an asked name, the reference that names it and its first argument, in the
    order of the references. It is told by the name alone, so whoever reads it asks what the call was linked to. A call
    with nothing between its parentheses is not told of; in Kotlin, a first argument that is passed by name or spread is
    not read.
  - An annotation is asked for where its written name is a full name of the list, or an end of it from a dot on, also
    under another name that a Kotlin import gives it. A reader knows no more of a name, so another `@Query` is read the
    same way.
  - Both are read alike: a text of up to 8,192 bytes, written as one literal, a Java text block or a Kotlin raw text
    (also with `.trimIndent()` or `.trimMargin()`, with no argument, directly after it), and such texts joined by `+`,
    with parentheses around them or not. The escapes, the indent of a text block and the breaks of lines are read as the
    language defines them, so that the text is the one the program sees. `true` and `false` are `Given.Truth`, a
    name that stands alone is `Name`, as of any annotation.
  - A call's first argument that is the name of a local of a body, alone or in parentheses, is read as the text the
    local is declared with, written in one of the ways above: in Java a local that nothing in its scope assigns,
    before or after the call, in Kotlin a `val` with its value. The name is the local that is in scope where the call
    stands, found as for the receiver of a call, also from a lambda or a local function inside the body. It stays a
    name where the local is assigned, is declared without a value or with one that is no such text (another name too),
    or is bound again by something else: a parameter, a loop or `catch` variable, a pattern, a `when` subject, a type
    test in Kotlin, Kotlin's `it`. In a file with a syntax error no local is read, since the assignment may be in
    what was not taken.
  - In a class that is written in a body (anonymous, `object`, `object : T`, a local class) no local declared outside
    that class is read, whether or not the class shows a supertype: it may inherit a field or property of the name,
    which is then the one that is meant and which the file does not show. Lost with that are the callbacks written
    as such classes that pass a local of the method around, and in Kotlin also what such a class gives its supertype
    (Java's `new T(x) {}` reads `x` outside the class). A local and a call that are both in the class are read.
    In a Kotlin script, an object written with nothing declared around it cannot be told apart, so from there on no
    local and no constant is read.
  - **A constant of the same file** that the argument or the value names, alone or among texts joined by `+`, is told too
    (`FileFacts.constants`), and the argument is then `Given.Joined`: texts, and the references that read the names. The
    reader copies the text of a constant only where an asked call or annotation of that file writes its name, or a
    constant that is read so does, and decides nothing by it. Which declaration a name means is what the platform links:
    `framework/facts/constants.blood` puts the text together only where the link is exact and to one constant of this file.
    - In Java a constant is a field that is final, or of an interface, of type `String`, with its text where it is
      declared. In Kotlin it is a `val` with its text there and no getter, delegate, receiver, `open`, `override` or
      `lateinit`. A name inside the text of a constant is followed in Kotlin only to a `const val`, since another `val`
      may not have its value yet. In Java one that is reached through `this` inside such a text is not followed: that is
      no constant to the language, and may be `null` still.
    - At most four constants deep, 8,192 bytes and 1,024 parts. Each constant that is read spends one of the 512 texts
      below, once however many calls name it. A call that only names constants spends none; one that joins a name with a
      text spends one, as does every further call that passes the same local.
    - What the calls and values of one file may put together from constants is bounded as well: 4,194,304 bytes and parts
      (`MAX_PUT_TOGETHER`, 512 x 8,192). Each is charged with the largest constant of each name that it writes, before it
      is told. One that no longer fits is not told and is counted into `QUERY_TEXTS_CUT`; a smaller one after it is.
    - Not read for a query: a constant of another file, a link that is not exact, a name that in Kotlin is a parameter of the
      constructor where it stands, `.formatted(..)`, `String.format`, a number among
      the parts, a template of Kotlin, `NAME.trimIndent()` at the call, and every constant of a file that the parser did
      not take whole.
    - In Kotlin a name inside a class that takes over a type from outside, or under a receiver that nothing shows, is
      linked to the file's own declaration, as every name is. Where that type has a member of the name, the text read is
      the wrong one.
  - **Texts by their words.** A framework can ask for every text that holds one of some words (`asked_words`: `from`,
    `into`, `join`, `update`, in any case). Only Kotlin's reader tells them (`FileFacts.written`), from anywhere in the
    code but annotations: a literal, or literals and values joined by `+`, with the declaration around it, its line and
    the asked call that it is given to first, there or through a `val` that nothing assigns. What the program puts in
    (`$x`, `${..}`, what is no literal between two `+`) is one sign, U+0001 (`PUT_IN`), and a text inside it is a text
    of its own; a literal that is put in (`${'$'}`) is its text. A text with a part that is not read, as an escape that
    is not followed, is not told, since that part could open a comment or a quoted text. They count into the 512 texts and 8,192 bytes of their own, and what is over into `QUERY_TEXTS_CUT`.
  - **The values that are followed.** A framework also names in its manifest the annotations, and of each the values,
    whose names it follows to constants of any file (`followed`): `spring` the `value` and `path` of its six mappings,
    `jakarta` the `value` of `@Path`. The readers tell them only in the files that are read again at the join
    (`TextAsks.following`), by the references that read their names (`Given.Joined`), also where the file declares
    none of the names; of a file that declares a wanted constant they copy the constants of those names, Kotlin's
    only the `const val`s. There, and in what a followed call is given first, a template of Kotlin that only names
    are put into (`"$PREFIX/start"`, `"${Paths.X}/{id}"`) is read as the text with those names; with anything else
    put in, as a call, `?.` or `this`, the whole text is not read.
  - **The calls that are followed.** A framework names in its manifest calls, as they are written (`followed_calls`),
    with the packages that a file must import from, by a name or by `*`, to be asked at all, so that `map.get(KEY)`
    elsewhere costs nothing. Only a file that is read again at the join is asked (`TextAsks.following`), so neither the
    second pass nor its 512 texts change. Of each such call, and of every call that is given a function, whatever its
    name, Kotlin's reader tells the line that it ends on (`FileFacts.spans`, the first `MAX_SPANS`, 4,096, of a file),
    also with nothing in its parentheses. Of what a followed call is given first it tells the text, or the names by
    their references, whether the file declares them or not, against a bound of its own (`MAX_FOLLOWED_TEXTS`, 1,024),
    so that followed calls starve no annotation or query. What is over either bound is counted (`untold_texts`). A
    name that no reference reads, as a local or a parameter, stays a name; an argument that is passed by name is not
    read. `ktor` is the one shipped plugin that follows calls.
  - **The type of a first argument** is asked for apart, by the full name of a member from outside (`typed_calls`:
    `jakarta.persistence.EntityManager.persist`). For a call of such a name `FileFacts.passed` has the place of the
    argument's term, or of the written type where it names a class, and no text: none is read, held or counted for it.
    Where every name that the call may mean is such a member, the platform types the argument as it types a receiver,
    after all references of the file are settled, so that no link depends on it (`FileResolution.passed_types`).
  - **The type of what receives a call** is asked for by the full name of a function that stands in a package and is
    added to a type (`receiver_calls`: `org.springframework.data.repository.findByIdOrNull`). Where every name that a
    call may mean is such a function, the platform types what is written before the call, also after all links are
    settled (`FileResolution.receiver_types`), with whether that is sure. A call with nothing before it, and a method
    reference, are not typed.
  - Not read: a text with a `$` template, save as above where values are followed; a call or a number among the
    parts, or a name of anything but such a constant; a field that is none, a parameter, `String.format` or a builder; an escape that is not followed, and in a Java text block every `\u`; a
    text over 8,192 bytes, a literal written in more than 65,536, or more than 1,024 signs and parentheses.
  - Not read either, so that no shorter or other text is taken for the one the program has: what stands where the
    parser could not take something beside it (an `ERROR` among the arguments of the call, the values of the
    annotation, the items of an array or within parentheses); and, with a space beyond ASCII where the blanks of a
    line are cut, which these readers do not cut, a Java text block (at the start or the end of a line) and a trimmed
    Kotlin raw text (at the start of one).
  - At most 512 texts of one file are read so: each call that is given a text spends one, so also each call that passes
    the same local, and each text that an annotation gives. A call without a text spends none and is always told, since
    many of the names are ordinary (`Arrays.stream(xs)`). Past the bound no call with a text is told and annotations are
    read as any other; the revision counts each call, and each value that was not read as it would have been
    (`QUERY_TEXTS_CUT`, `FileFacts.untold_texts`), and says of which file.
  - Every other value keeps its bound of 256 bytes and is read as before. Arguments of other calls are not kept.
- A framework's note on a row is only names, of annotations written `@A, @B` or of what is called written `name()`
  (`names_only`). The worker drops a row
  with another note; an element with other evidence is left out before anything numbers by it, with all inside it, and
  `check_revision` refuses one that is there all the same.

### Text in rows

Every text from the repository is cut to its column before it becomes a key of anything: a long one ends in `~` and a
digest, so that two stay two. That holds for names, qualified names, keys and signatures of elements, outside ones
included, and for the names of unresolved references.

## From names to dependencies

Three parties, one question each:

- The **language** says what is written: a `Reference`, and the terms, written types, scopes and declaration heads
  (`Shape`) it points into. It decides nothing about what a name means.
- The **platform** decides what it means: one symbol table and one lookup order for every language on it, so that Java
  and Kotlin share both and see each other's declarations.
- The **core** holds what every platform has to answer: the buckets, the certainties, the rows and the checks.

A language also hands over `aleph.core.Library`, which is data: the names that need no import, what the functions of
its standard library give back, and what its compiler writes into some declarations (`generated`: for a kind or a
modifier, the names of members and the supertypes that are not written). Kotlin's is `aleph.lang.kotlin.library()`.
The platform holds no name of a language's or a library's package: the language's own package (`own`) and the packages
with no functions (`without_functions`) are fields of that data.

### What a language tells of common libraries

`Library` also describes the libraries a repository commonly uses, as far as the lookup order needs it. Kotlin's is in
`lang/kotlin/libraries.blood`, for Ktor, Exposed and kotlinx.

| Field | Says | Without it |
|---|---|---|
| `rules` with `needs`, `free`, `of` | What a function or property of a library gives, and what receives the function passed to it. `needs`: only where the file imports it, by name or with its package. `free`: only written without a receiver. `of`: only on that type, and with `on` as `Type` only a function of the type itself. `first_only`: of several functions passed only the first argument | The receiver is unknown and nothing is typed |
| `function_types` | The types from outside that a function written in place can stand for, with the type argument each of its parameters takes | The parameters of such a function are unknown |
| `restated` | The methods every value has, by name and number of parameters. A contract that writes one again still asks for one function | It asks for two, and no function stands for it |
| `map_entry` | The full name of the type of one entry of a map | The name of the map with `.Entry` |
| `rules` on `Descendant`, with `extended` | The same for a type that takes over one from outside, as a table does. `body` names the parameter the receiver belongs to, `beside` what the other functions of the call receive | As above |
| `answers` | Every name a type from outside answers to: its members, those it takes over, and the extensions for it. As an implicit receiver, it then hides no other name. With `members`, the names are members and member types only, and no companion above has more; `values` names those that are no method, and `without_arguments` the methods that a call given nothing can mean | It may have any name, so names further out are candidates |
| `keyed` | A key whose type says what is kept under it, as Ktor's `AttributeKey<T>` | What an index gives is unknown |
| `quiet` | Packages whose wildcard import replaces no default name, but those listed | A default name is a candidate under such an import |
| `declares` | The types a package, or a type, declares, so that a wildcard import of it is certain (below) | The type is a candidate |
| `asked_functions`, `functions` | Of the names asked for, the functions that each package read declares at its top, and that each type of receiver has as members, by every version read or by some (below) | A function that a wildcard import brings is a candidate |

**What a wildcard import brings.** A name under one or more imports on demand from outside is certain only where exactly
one of them leads to a type that `declares` lists for sure, and none of the others may bring it by some version of what
it names (`perhaps`). Two that list it do not compile where the name is used, so both stay candidates, as both languages
refuse the name. What no list names is a candidate under every import, also under a package that is listed: a version
that is not read may have it, and so may a package nobody lists, so a list never says that a name is not somewhere. An
import of the name itself, and a type that the own package declares, come before every wildcard. Where an imported
package that no list knows declares a type of a listed name, the certain link is still right: a compiler refuses the name
of two types, so a program that compiles does not have both. That holds of two types only, not of what else may have the
name (the known gaps below).

**Functions brought by a wildcard.** Two packages may each declare a function of one name, and a program with both
compiles, so the rule for types does not hold: a package that no list knows may be the one that is meant. A function is
therefore certain only where one package imported whole declares it in every version read, and every other wildcard
import of the file is known to bring none: a package that was read and has no function of the name in any version, a
package of the repository (what it declares is looked up before), or the language's own library. What the file, its
package or a receiver around gives comes first. No receiver around may have a member of the name, which the language
takes before an import, so each receiver from outside must be one whose members were read: inside a `route` of Ktor,
`handle` is not taken from `resources.*`, and inside a function whose receiver no list knows nothing is certain. Only
the names that a framework reads code by are asked (`ASKED` in `Generate.java`: Ktor's routing, and what starts a
server or a test of one). It is read from the `kotlin.Metadata` of the jars, which has the names that Kotlin code
writes and says which functions are public. So `routing.*` beside `resources.*` leaves `get` open, since both declare
it, and `routing.*` alone makes it exact. What a framework is told of a call that stays open (`Meaning.OneOf`) leaves
out each package that is known to declare no function of the name, also past the eight candidates that are linked.

**The frameworks.** The JVM platform holds what the common packages of Jakarta, Spring, MicroProfile, Quarkus, Lombok,
JUnit, Mockito and AssertJ declare (`lang/jvm/frameworks.blood`), and gives it to Java and Kotlin alike
(`plugins/registry.blood`). Which packages: `FRAMEWORK_PACKAGES` in `tools/library-data/Generate.java`. Most are read
from several versions, and a name is sure only where every one read that has the package declares it. JUnit 4,
`jakarta.inject` and `jakarta.transaction` are read from one. A framework's lists are `open`: they say what a package or a type declares and never that it declares nothing else. So under a class that
extends a type of a framework, a name of an import stays a candidate unless that type, or one above it, is listed to
declare it as a member type. A type is listed under its package where it is public, and under its outer type where it
is a public static member of one.

**The types of Panache** that code takes over (`PanacheEntity`, `PanacheEntityBase`, `PanacheRepository`,
`PanacheRepositoryBase`, `PanacheCompanion`, `PanacheCompanionBase`, of Hibernate ORM and Reactive, Java's and Kotlin's)
are listed with all their names in `answers`, marked `members`: what the type and every type above it declare in any
version read, public or protected, static ones and member types included, and without the methods a compiler writes.
Which names are no method is told apart (`values`), and which methods take nothing or a vararg alone
(`without_arguments`). Kotlin is also told the names it reads for getters, and Java is not. A type gets a row only where
every type above it is read; all of them do. So:

- in Java, a name that no listed method has is not one of the type's methods: a method of an outer class is certain
  inside an entity, and a static import is what is meant, also where a field has the name. A static import of the name of
  a listed method is not, since Java takes the member;
- in Kotlin, a call with nothing before it that one value around answers to is that one's, where all that the other
  values around take over from outside is listed and lacks the name: `find` in the companion of a `PanacheEntity`, and in
  a method of the entity itself. A name that no value around has is not found. The member comes before an import on demand
  and a default name where it is a method and the call is given something or the method takes nothing: `list()`, which no
  member of Panache takes, goes to the import;
- in Kotlin an extension of the program of a listed name is only likely, as the member comes first;
- where something taken over is not listed, as `Comparable` on an entity, all stays as without the list.

An extension on a value of any type is in none of these rows.

`make library-data` reads it from the published jars pinned in `tools/library-data/pins.txt`; the rules are written by
hand. A rule only applies where the repository declares nothing that may be called instead, and only to the function that
is meant: a name imported by itself decides which one that is, whatever a wildcard would bring, and of the functions
passed to one call only the one after the parentheses gets the receiver.

A name is left unsure where the lists may not hold what answers to it:

- `answers` is read from one current version of each library, and for Ktor also from the last 2.x, whose packages have
  the same names (but for its extensions on any value at all). Within those versions it holds more than is so.
- A file that imports the name from a library the data does not read, or has a wildcard import of one, may bring an
  extension for the receiver, so the list says nothing there.

What remains: another version of a library, or a library that shares a package with a pinned one, can declare a function
that no read version has, and another function of that name is then named as certain. A function that a library has
hidden by a deprecation still counts, and a top-level property that holds a function does not. Another version of a
library can add a member that no read version has, and a name of the repository that
equals it is then named as certain where the library's member is meant. A type that only the current version of Ktor,
Exposed or kotlinx declares is listed in `declares` also for a project on the older one. Of a framework, a project on a
version older than every pinned one, or one that dropped a type after the last pinned one, can be told of a type it has
not.

Known gaps, where a name that means something else is certain:

- A type of the file's own package that Aleph does not read comes before every wildcard: one in Groovy or Scala beside
  the Java, in a file skipped for its size, in another jar with the same package, or in code that the build generates.
- A static import on demand of a class from outside may bring a field with the name of a listed type, and where a value
  is written Java takes the field.
- In Kotlin, another library imported whole may have a property with the name of a listed type.
- The names of a type of Panache are those of every version read, and a listed method comes before an import on demand,
  a static import of Java and an extension of the program. A project on a version that lacks the name, where an import
  gives it too, is told of a link into the type.
- Of the arguments of a call of such a method only whether there are any is compared: `deleteAll(x)`, which no member
  takes, is still the member's where an import offers one that does.
- An extension of the program with the name of a member of Panache, called on a value that is typed as Panache's own
  type (`fun PanacheEntityBase.persist()`): Kotlin takes the member.

### Two passes

Memory has to grow with the declarations of a revision, not with its text, so every file is parsed twice.

1. For every file: `extract`, `check_file`, `outline` (keeps the declarations, the imports and what the heads point
   into). Then once: `assemble`, the numbering of the elements in pre-order, `check_revision`, `Resolver.build` over the outlines and `Checker.new` / `add` over the
   elements. The elements are not stored yet: external ones join them in the second pass, and what each weighs is known
   only at the end, so every element is inserted once, after the roll-up.
2. For every file again: `extract`, `resolver.resolve(facts, at)`, `resolver.take_external_elements()` into
   `checker.add`, `checker.resolution(..)`, `dependencies` / `unresolved`, `checker.dependencies(..)`, store.

`assemble` and `Resolver.build` take the files in one order, and `at` is a file's place in it. Elements of the repository
have the ids `0..n-1`; elements from outside follow, in the order they are handed over. The worker compares the read
status of both readings; `resolve` answers `NotFound` for every reference of a file whose declarations are not those the
table took.

### A reference

A `Reference` names its source declaration, its scope, the name, the term or written type that is named, the line, how
the name is used and up to three dependency kinds. The use and what the target turns out to be pick the kind:

| Use | Written as | `kind` | `type_kind` | `value_kind` |
|---|---|---|---|---|
| `Import` | an import | the import | | |
| `Type` | a type | the type use | | |
| `Supertype` | a supertype | for a contract | for anything else | |
| `Call` | `name(..)` | a callable | a type that is created | a value that is invoked |
| `Value` | a read | a value | a type that is not a value | |
| `Write` | an assignment | a value that can change | | one that cannot. In Java that is a write too: a constructor gives a final field its value |
| `Update` | `+=`, `++` | also, when the value can change | | the read |
| `CallableRef` | `::name` | a callable | a type | a value |

Locals and parameters are not references. What a local was given is kept as a term, which is how its type is known.

### What a language tells of its lookups

Where languages differ in what a written name or call means, or in how one reaches what another declares, the difference
is data, so that the platform names no language. Each default is what happens without the field. What one language sees of
another by them is under "Between Java and Kotlin".

| Where | Field | Says |
|---|---|---|
| `Import` | `is_static` | It brings members of a type, not the type |
| `CallShape` | `meant` | What the writing of the call allows: `Any` (a callable, a type that is created, a value that is invoked), `Callable` (only a callable, never a type or a value of that name) or `Type` (only a type that is created, by its constructors) |
| `CallShape` | `from_below` | The call is made by what takes the type over, which may use a constructor marked for subtypes from another package |
| `Term` | `or_plain` | For a member: the one of the type of `of` where that type has such an entry, else the plain name |
| `Shape` | `read_by_call` | The value is also read by calling its name without arguments, which gives its own type |
| `Shape` | `made`, `made_perhaps`, `lists_unwritten`, `made_types`, `made_constructors` | The members that the build writes for a type (`Made`), those that may be written and are not followed, that there are no others, the types it writes inside it (`MadeType`) and the number of parameters of each constructor it writes (`MadeConstructor`) |
| `Shape` | `across` | How another language reaches the declaration (`Across`): the `name` of a callable, or what `reads` and `writes` a value, each as usual, as given or hidden; whether a value `is_bare` (reached without a callable); whether it `is_lifted` out of an only instance; which arguments a call `leaves_out`; whether a callable is `read_as_value`; whether a type `passes_content`, which hides what takes or gives it |
| `FileFacts` | `holder_name` | The name that holds what the file declares at its top |
| `Reference` | `across_kind`, `across_write_kind` | The kind where the target is of another language and is used as something else than it is there: a value that is called, a callable that is read |
| `Library` | `phased` | A call is tried without converting values, then with, then with a variable number of arguments |
| `Library` | `boxes` | A plain type and the type that wraps its values |
| `Library` | `types_are_no_values` | The name of a type is never a value, so one from outside is used and not read, and an import that is not static names a type |
| `Library` | `same_as` | What a type of the language is called on the platform: `plain`, and `boxed` where it is written as a type that also has no value |
| `Library` | `subtypes_in_package` | What is marked for subtypes is also seen in its package, and by no one else |
| `Library` | `through_holder` | What a file declares at its top that is no type is reached from another language through a holder |
| `Library` | `outward_accessors`, `inward_accessors` | How a value is reached through callables from another language, and which callables of another language are read and assigned as values. Each is a `prefix`, whether it `writes`, and whether it `keeps` the prefix in the value's name |
| `Library` | `instance_name` | The static value through which another language reaches the only instance of a type |
| `Library` | `passed_as_content` | Types from outside that are like one that `passes_content` |

The Java reader sets the first five and what is made, the kinds of a `Reference`, and `read_as_value` on the elements of an annotation. Java's
library gives `phased`, `boxes`, `subtypes_in_package` and `types_are_no_values`, and `restated`, `map_entry` and
`function_types` of the section before. The Kotlin reader sets the rest of `across`
and `holder_name`, and Kotlin's library gives `same_as`, `through_holder`, the accessors, `instance_name` and
`passed_as_content`, which are used only where a repository holds both languages.

### What `resolve` answers

One outcome for every reference, in the file's order, and the links those give.

| Bucket | Targets | It says |
|---|---|---|
| Exact | one element of the repository | This one |
| Container | a type or a file | Something inside it: overloads of one holder, a member the language writes into it, a name it does not declare while it takes something over from outside |
| Candidate | 1 to 8 | One of these |
| External | 1 to 8 external elements | Outside the repository; `Candidate` certainty where that is a guess |
| Unresolved | none, with a reason | `NotFound`, `ReceiverUnknown` or `TooMany` |
| Prefix | none | Part of a longer qualified name, which names nothing by itself |

The rules of the contract:

- **Certainty is never invented.** A rule that cannot prove its case yields a candidate, or nothing. Losing a
  dependency is acceptable, a wrong exact or container is not.
- **No result depends on the order of the files.** What is remembered between references costs a reader the same
  whoever asked first, and nothing that reached a bound or went round in a circle is remembered between files. What was
  found past a bound or in a circle is a candidate at most.
- `TooMany` means more than eight declarations fit, or telling which would have cost more than one reference may
  (20,000 steps, and 2,000,000 plus 200 per reference for a whole file). A search that was cut short claims nothing.
- `checker.resolution` proves that there is one outcome for every reference, that the buckets add up and that the links
  say what the outcomes say and nothing surer. `checker.dependencies` checks the rows.
- A row is one source, target, kind and certainty, with the count and the first 20 lines.

### The lookup order of the JVM platform

For a name with nothing before it:

1. A local of the body, which the language settles. The supertypes in a declaration's header are looked up around it,
   not among its own members.
2. The implicit receivers around the place, innermost first, each in turn: the members of it and of its supertypes, then
   the extensions that certainly take it. A type around the place is a receiver twice, as a value and then as what its
   name reaches (nested types, entries, its companions); past a type inside it that is not an inner one, only the second.
   A value that holds a function, when invoked, and types declared in a body are found on the way.
3. What the file sees without a full name, in three places: its imports by name; what it declares together with its
   package (the same source set first, then the same module); its wildcard imports. An import by name that points into
   the repository and names nothing there, as that of generated code does, ends the search: the name stays unresolved. A
   wildcard import of a type brings in what the type itself declares. Known gap: in Kotlin, a class nested in a type from
   outside that a class around the place takes over comes before what the file declares at its top, its package and the
   wildcards. Nothing lists such classes for Kotlin, and a type of the repository is still taken as certain there.
4. The language's library, then wildcard imports from outside. A wildcard import from outside comes before what needs no
   import, so where a file has one of a package that may declare a default name (`own` and `quiet` say which do not),
   that name is a candidate. The basic types (`String`, `Int` and the like) stay exact. A type that one of the imported
   packages is known to declare (`declares`), where no other of them does or may, is that one; in Kotlin
   not inside a class that takes over a type from outside, where it is a candidate. A function is that of one of
   them only under the stricter rule above ("Functions brought by a wildcard").

A function that tests or casts `this` (`is`, `!is`, `as` or `assertIs`, in a `when` too) has no certain bare name, also
where its type is read from its body; `this` in the body of an enum entry is not certain either. Smart casts are followed only for
a plain name tested with `is`. Where a name or a path is tested or cast otherwise (`!is`, `as`, `as?`, a path such as
`a.b`, `===`, `when` with `is`, `assertIs`), what is reached through it below that place is a candidate (in
`when (val y = x)` through both names), and so is what is
reached through a local that is assigned again. Places are compared by their text inside one declaration, so a test in one
branch also doubts what stands after the branch. No other contract than that of `assertIs` is read: after a call of one,
the member of the written type is still named as certain.

**What a type takes over from outside (Kotlin).** A name that a type of the program does not declare, while it takes
something over from outside, is inside the type (`Container`): `orders.save(x)` of `interface Orders : JpaRepository<..>`.
It is not claimed where the value may be a narrower type that has the name: a type below declares it, or a contract does
that shares a type below with the written one. Which types are below is told by the names that supertypes are written
with, renamed imports and aliases included, so that two types of one name count as one; past 256 of them nothing is
claimed. A declaration that the calling file cannot see (private elsewhere, of test code) stands against nothing.

*A call with no receiver* that leads to nothing in the program is inside the one value around that takes something over
from outside, as with `this.` before it. Kotlin asks the receivers from the inside out, so it is claimed only where
exactly one of them may answer and every other is known not to. It is left unresolved

- in a function passed where nothing shows its receiver (`transaction { find(..) }`), and in one that no call is given;
- where two values around take something over, as an entity and its companion do, and in what stands inside such a class
  and is not `inner`, unless all that the other value takes over is listed with its members and lacks the name (Panache's:
  `find` in the companion of an entity is the companion's, and `persist`, which both have, is not told). A value that is
  listed without the name does not have it: `helper()` in such a companion, which nothing declares, is not found;
- where a declaration around has context receivers, or a type around declares an extension of the name;
- where the file's package has code that is not read, as a generator's: the file writes a type by a single name that
  nothing explains, which also holds for a type of Java or Kotlin that the platform does not list (`StringBuffer`). So is
  a call that is given nothing but a function after it (`helloReply { .. }`);
- for a name in capitals, one that every value has, and one the language writes into the type.

*A call on the name of a class* (`Hero.findById(1)`) is inside its companion where that takes something over from outside.

`super<B>` is looked up in `B`, and `super@Outer` above the type so named. The receivers of the functions written in a
signature's expression are kept for other files, so it is typed there as in its own.

**Operators and passed functions.** A type may give any operator of its own, so what `a + b`, `-a`, `!a` or `a..b` gives
is a guess. Certain are a text with what is added to it, literals of one numeric type, and a range between `Int`
literals; a suffix and the size of a number decide its type (`1L`, `1.5f`, `3000000000`). A function passed by name goes to the parameter of that name. A property is what a call of its name runs where
it holds a function or a value with `invoke`; where nothing shows that, it is a candidate, and what the language or a
wildcard import gives under the name is offered beside it. A type that takes over a function type may have any such
`invoke`.

**Guessed receivers.** Where the type of an implicit receiver is only a guess, as in `with(a - b) { ... }`, the receiver
may be another, so no bare name there is certain. A function passed to a declaration that only may be the one called, and
that names the type the function receives, is treated more narrowly: what that receiver and those further out have is a
candidate, and so is a top-level extension, while a top-level function or property that needs no receiver stays certain.
Where the declaration names a type parameter there (`T.() -> Unit`), no bare name is certain. A guessed value gives
guesses in turn: its members, items, results and what it passes to a function.

A receiver of a type from outside, or of a type nothing shows, may have a member of any name, so a member found further
out is then a candidate, unless the library data lists what the type answers to and the name is not there, and the file
imports the name from nowhere the data does not read. So is a name that a type the receiver takes over from a library is
listed to answer to, as `index` in a table. A function written where nothing shows the receiver, one passed to a function
from outside, may have one. It has none where the library data, or every declaration of a call that is certain, says so.
A top-level function or property is a candidate where a receiver around is listed to answer to its name, or is one from
outside under such an import: the receiver's comes first in the language. Under a receiver that nothing shows it is still
named as certain.

**The arguments choose.** The declarations of a name are taken place by place. A place with one that certainly takes the
arguments ends the search; else all that may take them are kept, and more than one of them is a candidate. A declaration
takes no function written after the parentheses where its last parameter is a `vararg`, a class of the repository, a type
of the language's library that no function stands for (basic types, collections, `Sequence`, arrays and a few more), or a
type parameter bound to one of these; it is left out like one with too few parameters. Where a wildcard import from
outside leaves open what such a name means, the language's is assumed, and the declaration is left out as well.

The arguments written in the parentheses, the first eight of them, are compared with the parameters in their places, as
far as the text shows their types: one that is certainly not taken rules the declaration out, and a declaration certainly
takes the call only where every argument is certainly taken. Named arguments are not compared. An integer written where
it is passed, through `if`, `when` and blocks too, may also be a wider number, one that a name holds may not, and no value
of a basic type is one of a class that a library declares, nor the other way round. Where several certainly take the call,
the one whose parameters are all at least as narrow as those of every other is chosen, as the compiler does; not where two
parameters differ in whether they take no value, or one is written under an alias or has type arguments, which are not
compared. A member that replaces one of a supertype hides it. Where all are ruled out, they are candidates: a type may be
wrong.

**Only what the source can see is offered.** A private declaration is seen in its file, an internal one in its build
module, and a declaration of test code only by test code.

For `a.name`, the type of `a` decides: a member of it or of a supertype; else an extension that takes it, or that takes
its companion where `a` names the type; else a function every value has. Extensions are tried from the nearest: those of
the bodies and types around the place, then the three places of a file. One that a body declares counts only where it is
in scope, so not in another block nor above its declaration; two of one body that take the value are candidates. A name
found by none of these is `Container` on the type only where the language writes it there, or where the type takes
something over from outside and, for a value of a type that can be taken over, no type below it and no contract of the
repository declares the name. Else a call takes it from a wildcard import from outside as a candidate, and everything
else stays unresolved. Where `a` is from outside, an extension in scope, else the member of that type, outside. A read
names a property, never an extension function without parentheses. Where nothing shows the type, a **call** takes the
extensions of the nearest level as candidates, and a **read** stays `ReceiverUnknown`, because a property of the unknown
type is far likelier than one added to another. A member is never guessed by its name.

Where several declarations have the name of an outer type, as two modules may give, the names inside it are looked for
in all of them, and more than one finding is a candidate. A wildcard import of a package that several modules have means
the one of the file's source set, else those of its module, else all of them, as candidates.

Outside the repository only full names are known. A capital starts a type, so `a.b.Type.Name` is a type in a type, except
where the file reads it as a value: then it is a value the type holds, as `TimeUnit.SECONDS` is, unless something is named
after it and it is not written as a constant is. An import from outside is the element the file's own use of it makes.

A type is known only from what is written or follows simply: a written type, a constructor call, the result of a
function, a literal, a cast or a type check, the parameter of a function passed to the library, a loop variable. There
is no inference of generics beyond what the receiver's type arguments show. What comes from one of several ways, as an
`if`, a `when` or `?:` gives it, has their type where they agree. Else it has what both take over: certainly, where
each way is certain, the type above has no type arguments, and everything else both take over, written or given by the
language as `Enum` is to an enum class, is above it too; else it, or the first, unsure. So is the type of the items of a
collection made from several arguments, and whatever is taken from an unsure value.

### Java's own rules on the JVM platform

They hold for a library that is `phased`, by the language of the place and not of what is named.

**Bare names.** Java searches type by type, from the inside out, and the innermost type that has a member of the name ends
the search, whether or not it takes the arguments. A call never means a value or a type of that name, and `new T(..)`
never a method. Static imports come after the types around: those by name, then the wildcards.

**A type from outside around the place** may have a member of the name that nobody reads. What is found further out, in an
outer type, the package or a wildcard import, is then a candidate, unless `answers` (for a type name `declares`) says that
the type from outside lacks the name. Two things stay certain: what an import by name brings, a static one too, because
the file imports it to use it; and a type in `java.lang` and the class's own name. Java's library has `answers` and
`declares` for the JDK types that are commonly extended. Of a framework's types only member types are listed, and their
lists are open, so none of them lacks a name; those of Panache alone are also listed in `answers` ("The types of
Panache").

**Choosing among overloads.** Each argument is strict (the same type, a subtype, a wider plain type), loose (boxed or
unboxed), unknown or impossible for its parameter. Callables that fit strictly come first, then those that fit loosely, then
those with a variable number of arguments. One left is exact; of several that are fully known the most specific is; else
the link goes to the type that holds them, or to each as a candidate. An array never refuses and never makes certain.

An overload whose parameters have the very types of the arguments is exact beside others of unknown types: whatever those
take, none is narrower. That needs types without type arguments, since `List<? extends Item>` is kept as `List<Item>`,
and no overload of an unknown type in a class further down, which may be the same method written again. Where the overload stays open but all that are left give the same type, what follows the call
is still known, as in `query.add(a).add(b).run()`.

**What a value of the JDK holds** (`lang/java/rules.blood`). `list.get(0)`, `for (var x : list)`, `map.entrySet()`,
`stream.map(..)`, `optional.orElse(..)`, a `CompletableFuture` and what they hand to a function have the types that the
type arguments name. A rule is chosen by the name of the method and the type before it, never by the arguments, so a name
is only listed where every overload gives the same. `remove`, `reduce` and `collect` are therefore left out, and so are
the types of the repository that extend a collection. `?` and `? super T` give nothing to read.

**A function where a type stands for one** (`lang/jvm/functions.blood`). The parameters of `x -> ..` have the types of the
one method that the asked contract promises, with its type arguments put in: a contract of the repository all of whose
supertypes are known, or one of the JDK in `function_types`. Of the contracts written in Kotlin only a `fun
interface` is taken so, and in Kotlin such a function has no implicit receiver. `Foo::bar` gives what `bar` does where there is one `bar`. Not
followed are a type parameter of the called method itself (`run(order, x -> ..)`), a contract that takes its method over
with other type arguments, what a function written as a block gives, and a function that is assigned or returned.

**A member the build writes.** A type with a Lombok annotation that adds members is marked by the reader
(`has_unwritten_members`). A name such a type does not declare is a `Container` link to it, and what it gives is unknown.
Where a type it takes over declares the name, that one is a candidate, since the build may write a nearer one.

**Where the text shows what is written** (`lang/java/made.blood`), the reader says so for the type: each member with its
name, what it takes and gives, who sees it, and the field behind it (`Shape.made`); the names that may be written and are
not followed (`made_perhaps`); that every other name is not written (`lists_unwritten`); the classes written inside the
type (`made_types`), whose members are in `made` too; and the constructors (`made_constructors`). The table then holds a
view for each, and a file of Java that names one with a field behind it reaches the field exactly, as `java.reads` or `java.writes`, and knows the
type of what follows. A name that is neither listed nor possible is looked up as if nothing were written. A repository
without Lombok, and Kotlin, get the rows they got before. A link through such a member says so in the row's `note`
(`@Getter getName()`, `@Slf4j log`): the different ones of a row, at most three, which some of its places went through.

| Lombok | Followed |
|---|---|
| `@Getter`, `@Setter` on a type or a field, `@Data`, `@Value` | Each accessor, with the level of access asked for. `isOpen` and `setOpen` for a `boolean open`; a `boolean isOpen` gets the same. A written method of the name, in any case of letters, that takes as many keeps it from being written |
| `@With` on a type or a field | `withName(v)`, which writes the field and gives the type |
| `@Slf4j`, `@Log4j2`, `@Log` and the like | `log`: a link to the type (`Container`), and the type of the logger, so calls on it are external and exact |
| `@Builder` on a type | `builder()`, `toBuilder()` where asked, and a class `OrderBuilder` in the type, with a method for each field that a constructor of all fields would take, which writes the field and gives the builder. `build()` gives the type. `builder()`, `build()` and the name of the class are a `Container` link to the type. A written method `builder`, whatever it takes, or `toBuilder()`, is the one that is meant. With a `@Singular` field, or where they would take the type past `MAX_MADE` members, no method for a field is followed |
| `@NoArgsConstructor`, `@AllArgsConstructor`, `@RequiredArgsConstructor`, and the constructor that `@Data`, `@Value` or `@Builder` writes where none is written or asked for | `new Order(..)`, `super(..)` and `this(..)` are exact to the type where a constructor that Lombok writes takes that many arguments and none in the source does. Its level of access holds |
| `@Builder` on a constructor or a method, of a generic type, a class in a class without `static` (in an interface or an annotation type it takes nothing of what is around), an enum, a record whose last component takes any number, or a type that writes a class of the builder's name; `@Jacksonized` | `builder` and `toBuilder` may be written. No method of a builder and no constructor is told |
| `staticName`, `staticConstructor` | The factory may be written; no constructor is told |
| `@ToString`, `@EqualsAndHashCode` | Their members stay as before: the names may be written |
| Any other annotation of Lombok on the type or a member, and any argument that is not known, such as `builderMethodName` | Nothing of the type is followed |

Nothing is followed either for a type written inside a method, for a file the grammar did not take whole, for a record
with annotations for accessors, where the first letter that decides a name is not of ASCII, inside a type with
`@Accessors`, which holds for every type in it, past 512 fields or 32 annotations of one declaration, or where the
accessors alone are past `MAX_MADE` members.

The constructor of the required fields also takes a field marked `lombok.NonNull` that has no value. Where such a field
has an annotation of another library named `NonNull` or `NotNull`, how many it takes is not told, as which names Lombok
heeds is not worked out. A written constructor with as many parameters as a made one is not told apart from it by their
types, so the link stays as without the count. A made constructor of more than 64 parameters is not followed.

Where a file imports `lombok.*`, an annotation is Lombok's by its name, as Lombok itself takes it: also where the package has
a type of that name, but not where the file declares one at its top. Where it declares one inside another type, nothing is
followed.

**The class of a builder** has its name in the file also where nothing else of the builder is told (`builder_classes`),
and it hides any other type of the name. It is `OrderBuilder` for a builder on a type or a constructor; for one on a
method it is named after what the method returns (`VoidBuilder`, `IntBuilder`, `StringBuilder`, which hides the JDK's),
and after the type that has it where an array is returned; `builderClassName` names it outright. It is then a class of
the type with no member told, so its name and what is called on it are `Container` links. A class that is written under
the name gets the builder's members added into it, so it is marked as having members that no text shows.

A known gap: another type of the name may still be taken for the class, exactly, where `builderClassName` is not written
as a text, in a file the grammar did not take whole, and where it is open whether the annotation is Lombok's (under
`import lombok.*` beside a nested type of its name).

**`lombok.config`** (`unsettled_folders`, `forget_made`). A file that sets anything but what is known to change no member,
or that imports another, or that could not be read (a link, too large) takes all of this back for its folder and all
below. The classes of builders keep their names, with no member told: where a configuration renames them
(`lombok.builder.className`), another type under the old name is taken for them, as a `Container`. Not seen are a
configuration above the root of the repository and one that the build writes.

**Protected.** A constructor marked so is seen from its package, from `super(..)` and from `new T(..) {}`, and by no other
`new`. A member that is not static is seen from another package only through a value of the class of the place or one below.

### Between Java and Kotlin

Each language reaches the other's declarations by the names the compilers give them, and the link leads to the declaration
as it is written. Its kind follows what is reached: a Kotlin property read through `getName()` is `java.reads`, a Java
`getName()` read as `obj.name` is `kotlin.calls`.

| Java writes | It reaches |
|---|---|
| `x.getName()`, `x.setName(v)`, `x.isOpen()` | The property, read or assigned. `@get:JvmName` and `@set:JvmName` rename them |
| `ToolsKt.run()`, also imported | What `Tools.kt` declares at its top, or under the name of `@file:JvmName`. An extension takes its receiver first |
| `Registry.INSTANCE`, `Shop.Companion` | The object, which is read. The name alone, before a member, is a type use |
| `Shop.create()`, `Shop.LIMIT`, `x.field` | What `@JvmStatic`, `const`, `@JvmField` and `lateinit` hand out without the instance or without a getter |
| A call that leaves arguments out | Where `@JvmOverloads` says so, and a constructor whose parameters all have defaults |

| Kotlin writes | It reaches |
|---|---|
| `x.name`, `x.isOpen` | `getName()`, `isOpen()`, where no field that is seen has the name. `getURL()` is `url` |
| `x.name = v`, `x.name += v` | `setName(..)` that takes the very type the getter gives; `+=` depends on both |
| `annotation.value` | The element of a Java annotation, or the component of a record |

A Java method replaces what reads or assigns a Kotlin property above it only where it takes the same type. Where a type is
not written (`open var count = 0`) both stay candidates.

**Not seen from Java,** as `NotFound` and never as a guess: aliases, `internal` members, `suspend` functions, what
`@JvmSynthetic` hides, and what takes or gives a value class, whose names the compiler changes. So is a setter marked
`protected`, `@JvmStatic` on one accessor alone, a file whose name does not begin with an ASCII letter, digit or `_`,
and what several files share by `@JvmMultifileClass`. Of what Lombok writes nothing is offered to Kotlin: a getter read
as a property is a link to its type.

**Views** (`lang/jvm/views.blood`). What another language sees of a declaration is a symbol of its own in the table that
leads to the same element, so that choosing among overloads needs no second set of rules. They are made only for a
repository that holds two languages. A callable with more than 16 parameters that may be left out one after the other
gets no view for each, and calls that leave some out are then possible, never certain.

**One type under two names.** A type that passes between the languages is compared by its name on the platform
(`same_as`): `kotlin.Int` is `int`, and `java.lang.Integer` where it may be null. A type without a row makes the
answer "possible" and never "no". A Kotlin value that may be null is possible for a plain type (`int`), never certain: a
check for null before the call is not followed. A repository of one language never uses any of this.

### The lookup of the `ecma` platform

A name of a TypeScript or JavaScript file is one of these, in this order:

1. **A local**, a parameter or a type parameter. The language finds these itself, with the scopes, hoisting and shadowing
   of the language. They are no references.
2. **A declaration of the file**, or what an **import** brings. A declaration wins.
3. **A name that every file has**, such as `Promise` or `document`. The language gives the list. These are elements of one
   external package named `globalThis`, which is what JavaScript calls the object that holds them.
4. Nobody's: `NotFound`.

A name is looked for as a type where a type is written, and as a value elsewhere; a class and an enum are both.

**Imports.** A relative specifier is tried as written, then with each ending the platform knows, then as a directory with an
`index` file; `./a.js` also finds `a.ts`, as the TypeScript compiler does. A bare specifier is a package from outside when a
`package.json` at or above the file names it (or its `@types`), or when it is a module of Node.js: `fs` and `node:fs` are one
package, `node:fs`. A package of this repository is not outside, and an import of one by its name is `NotFound` for now, as
is anything that only `tsconfig.json` explains. A deep path belongs to its package: `lodash/fp` is `lodash`.

**Exports.** What an import asks for is looked up in the exports of the file and followed through files that hand it on, up
to 8 files and 64 `export *` in one. A name that a file takes over from a package with `export *` ends at the file, as
`Container`. Two files that both offer a name through `export *` make it a `Candidate`.

**Members.** A member of a namespace import is an export of that file. One of something outside is outside, one level deep:
`vi.fn()` is `vitest::vi.fn`. One of a class or an enum named by its name is its static member. One of `this` is a member of
the class around it, a static one in a static member and one of its instances elsewhere. One of a value is found where the
type of the value is followed, as below, and is `ReceiverUnknown` elsewhere.

**The types of values.** Nothing is inferred: a type is taken from what a file writes.

| Written | The value has the type |
|---|---|
| A parameter, or a `const`, `let` or `var` of a body, with `: T`; also optional, and `T \| null \| undefined` | `T` |
| `x as T` | `T` |
| `x!`, `(x)`, `x satisfies T` | That of `x` |
| `new X()` | `X`, where it is a class of the repository |
| A `const` of a body given a value of these, with no type of its own | That of the value |
| A variable of the file, a property, a parameter that is a property, a getter, with a written type | That type |
| A call of a function or a method with a written result | That type |
| A value of an alias of a name, `type A = B` | That of `B`, through at most 8 aliases |
| A name that an alias writes as an object type, `type A = { b: B }` | `b` is something inside `A`, so `Container`; its value has the type `B` |
| A value of an alias that takes its members from other types: `X["a"]`, `A & B` with no part that is a primitive, a literal, a list, a tuple or a function, `Partial`, `Pick`, `Omit`, `Required`, `Readonly`, `NonNullable<X["a"]>` | Any name asked of it is something inside the alias, so `Container`; what that gives is unknown |
| A name taken apart, `({ a }: T)` or `const { a } = x`, also as `a: b` | That of the member `a` of `T` or of `x`. Where the parameter writes an object type, the type written there |

- The language keeps what each local holds as a term, made where the declaration stands. A use above it in the text is
  unknown, and so is a name that another block binds again.
- `T` is looked up in the file that writes it, never in the one that uses the value, as the dependency on the type is,
  through files that hand it on. Two declarations of one name, two files that fit one specifier and a cut search say
  nothing. A type parameter, a type declared in a body and the types TypeScript computes, such as `Partial` or `Record`,
  are not followed. A name such as `Partial` or `Record` is TypeScript's only where the file neither declares nor imports
  it. A computed type that keeps members says where a member is only through an alias that names it; written on a field,
  a parameter or a variable it says nothing, and neither does an alias of a union, a list, a tuple, a function, a
  condition, a mapped type or `ReturnType`.
- The target is the member that the class or interface declares, of its instances only, as `Exact`. A constructor is no
  member. A name it does not declare stays `ReceiverUnknown`, because it may be inherited. The type arguments of `X<A>`
  are not applied.
- What is asked of a value of a type from outside is a dependency on the type, as `External`: `when.getTime()` of a `Date`
  ends at `globalThis::Date`. No member is named, since the code may have narrowed the value, and what it gives is
  unknown. Where the type is written with arguments nothing is said, since the type may be computed from them, and so for
  a type that is the default or the whole of a package. It is not `Container`, which the core keeps for the repository.
- A name or a path that the file tests with `instanceof` anywhere can hold a type below the written one, so what is asked
  of it is a `Candidate`. So are `this`, what an assignment in such a test assigns to, and `a.b` where the test is of
  `a["b"]`.
- A result that is not written is not followed, and neither is that of a function or method that writes further forms of
  its head: one of them may give a type below the one the body writes. A method that an object type writes has no
  result that is followed.
- A name taken apart with a default, where no type is written for the whole, can hold what the default gives, so what is
  asked of it is a `Candidate`. A pattern inside a pattern, what is left over and the items of a list give nothing.

A read or a write of a member is a reference directly after a name of the file or an import, `this` or `super`.
Otherwise it is one only where its chain starts at a cast, at `new` or at a parameter or variable of a body of which the
file shows something: a written type that can be followed, or for a `const` a value that starts at a cast, at `new`, at a
name the file declares, at an import by a relative path, at `this` or at another such local. So `query.data` of
`const query = useQuery(..)` from a package is none. Every other member is a reference only where it is called.

Following names may take 10,000 steps for one reference and 2 million for one file. Each type and member looked up for a
value counts a step of the file, and past the bound such a reference is `TooMany`.

### What is bounded

A file made to be expensive costs itself, never the run: steps per reference and per file, depth 48 for types of terms,
64 supertypes, 24 levels of a written signature, 64 declarations of one name weighed (more make the name crowded), 8
alias hops, 64 parameters and type parameters, 4 companions and 64 wildcard imports per file.
For Java and between the languages: 8 overloads compared pairwise, 4 names of one platform type and 16 leading capitals in a
getter's name. 512 members that the build writes for one type; past that, none of the type is followed.

The references of a file are resolved from the outside in: those inside more functions that receive something come later.
What such a function receives follows from a call a level further out, which is then remembered; taken from the inside
out, a deep nest would pass the bound of the depth.

## Kind tables

### `jvm`: platform, shipped

It declares no dependency kinds.

| Kind | Category | Sits in | Also |
|---|---|---|---|
| `jvm.gradle_module` | Module | top, `jvm.gradle_module`, `jvm.maven_module` | |
| `jvm.maven_module` | Module | top, `jvm.gradle_module`, `jvm.maven_module` | |
| `jvm.source_set` | Module | `jvm.gradle_module`, `jvm.maven_module` | part of its module |
| `jvm.loose_sources` | Module | top, `jvm.gradle_module`, `jvm.maven_module` (files outside any source set) | part of its module |
| `jvm.package` | Namespace | `jvm.source_set`, `jvm.loose_sources` | |
| `jvm.external_group` | Module | top (external packages that share their first two name parts) | external |
| `jvm.external_package` | Namespace | `jvm.external_group` | external |
| `jvm.external_type`, `_callable`, `_value` | Type, Callable, Value | `jvm.external_package`, `jvm.external_type` | external |

One package holding Java and Kotlin files is one element, which is why these kinds belong to neither language.

### `kotlin`: language, shipped, builds on `jvm`

It reads `.kt` files. `.kts` scripts are left out. All ids start with `kotlin.`. In the table:

- **types** are the class, interface, object, enum class, annotation class, companion object and anonymous object kinds;
- **callables** are the function, constructor and initializer kinds;
- **inside** is types, callables, property and enum entry: every place below a file where code can be written.

| Kind | Category | Sits in |
|---|---|---|
| `file` | File | `jvm.package` |
| `class`, `interface`, `object`, `enum_class`, `annotation_class` | Type | file, inside |
| `companion_object` | Type | class, interface, enum class, annotation class |
| `type_alias` | Type | file, types |
| `anonymous_object` | Type | inside (a class header too: a supertype's arguments, a delegate, a default value) |
| `enum_entry` | Value | enum class |
| `property` | Value | file, types, enum entry (a `val` or `var` of a constructor too) |
| `function` | Callable | file, inside (local functions too) |
| `constructor` | Callable | types |
| `initializer` | Callable | types, enum entry |

The source of a dependency is the innermost element around the text that states it.

| Dependency kind | Category | Source | Target |
|---|---|---|---|
| `kotlin.imports` | Import | the file | what is named: a declaration, or a package for `*` |
| `kotlin.extends` | Inheritance | a class, object or object expression | the class it takes over |
| `kotlin.implements` | Realization | a class, object, enum class or object expression | an interface among its supertypes |
| `kotlin.extends_interface` | Realization | an interface | an interface among its supertypes |
| `kotlin.implements_by_delegation` | Realization | a class or object | an interface it hands to another object with `by` |
| `kotlin.extension_of` | Extension | an extension function or property | the receiver type |
| `kotlin.property_type` | TypeUse | a property | its written type |
| `kotlin.parameter_type` | TypeUse | the declaration with the parameter | the written type |
| `kotlin.return_type` | TypeUse | a function | its written return type |
| `kotlin.aliases` | TypeUse | a type alias | the type it names |
| `kotlin.uses_type` | TypeUse | where it is written | any other type named: argument, bound, cast, check, `catch`, `::class` |
| `kotlin.calls` | Call | where it is written | a function |
| `kotlin.instantiates` | Call | where it is written | the type that is created, not its constructor |
| `kotlin.references_callable` | Call | where it is written | a function, or the type for a constructor reference |
| `kotlin.reads` | Access | where it is written | a property or enum entry |
| `kotlin.writes` | Access | where it is written | a property that is assigned after its declaration |
| `kotlin.annotated_with` | Annotation | what is annotated | the annotation class |

- `implements_by_delegation` (`class A : Port by impl`) is emitted instead of `implements` for that supertype.
- A delegated property (`val x by lazy { }`) is not that kind. Its delegate expression gives ordinary `calls` and
  `reads` from the property.
- A property reference such as `User::name` is `reads`, not `references_callable`.
- `x += y` reads and writes a `var`, and only reads a `val`. `a[i] = y` reads `a`.

**Constructs of a flow** (`lang/kotlin/flow.blood`): `if` is a branch, an `if` that is all an `else` holds, a label or
an annotation aside, its further condition, and any other `else` its otherwise; `when` a switch and each entry but
`else` a case; `for`, `while` and `do` loops; `catch` a handler; `break@` and `continue@` jumps; `&&` and `||`
operators; lambdas and anonymous functions passed functions. `?:`, `?.`, `try`, `finally` and annotation arguments
report nothing. The constructs in what an anonymous object passes to a supertype, and in what it delegates to, belong
to the declaration that makes the object.

Lambdas, anonymous functions, parameters, locals and accessors are not elements; what they contain belongs to the
enclosing element. Annotation arguments are constants, so nothing is declared in them.

**For other languages** (`lang/kotlin/across.blood`): the reader takes from the text how the compiler names a declaration for
Java. It knows `@JvmName`, `@JvmStatic`, `@JvmField`, `@JvmOverloads`, `@JvmSynthetic`, `@JvmMultifileClass`, `@JvmRecord` and
`@PublishedApi`, under an alias or the full name too, unless the file declares or imports another one of that name. A name
that is not a plain string hides the declaration.

### `ecma`: platform, shipped

What npm packages and folders are, for every language that runs on JavaScript. It declares no dependency kinds.

| Kind | Category | Sits in | Also |
|---|---|---|---|
| `ecma.npm_package` | Module | top, `ecma.npm_package` | |
| `ecma.loose_sources` | Module | top (files under no `package.json`) | |
| `ecma.directory` | Namespace | `ecma.npm_package`, `ecma.loose_sources` | |
| `ecma.external_package` | Module | top (a package from npm, a module of Node.js, or `globalThis`) | external |
| `ecma.external_type`, `_value` | Type, Value | `ecma.external_package` | external |

There is no external callable: an import does not say whether what it names is a function. Its use does, and that is the kind
of the dependency. A name is an external type when every use of it in the first file that needs it is one of a type.

A package and a folder are named by their directory, not by the `name` in `package.json`, and their keys are
`ecma.module:<directory>` and `ecma.directory:<package key>|<directory>`. The qualified name of a declaration is
`<path of the file>::<name>`, with `.` between a type and its member, because a name alone says nothing here.

### `typescript`: language, shipped, builds on `ecma`

It reads `.ts`, `.mts` and `.cts` with one grammar and `.tsx`, `.js`, `.jsx`, `.mjs` and `.cjs` with the other. JavaScript
is not a language of its own: the two import each other freely, and what JavaScript writes is a part of what TypeScript
does. All ids start with `typescript.`. **Code** is a function, method, constructor, variable or property.

| Kind | Category | Sits in |
|---|---|---|
| `file` | File | `ecma.directory` |
| `class` | Type | file, code (a class expression too, when it is given a name) |
| `interface`, `type_alias`, `enum` | Type | file, code |
| `enum_member` | Value | enum |
| `function` | Callable | file, code |
| `method` | Callable | class, interface (a getter or setter too) |
| `constructor` | Callable | class |
| `property` | Value | class, interface (a parameter with `private`, `public`, `readonly` too) |
| `variable` | Value | file |

- A `const` whose value is written as a function **is a function**: `const Panel = () => ..`. So is a field of a class whose
  value is one, as a method. A function handed to a call is not, so `memo(() => ..)` is a variable.
- A default export without a name is named `default`.
- Overload signatures are one function with its body, not several.
- Locals are no elements, and neither is a constant inside a function whose value is one. A function declared there is.
- What a namespace holds is an element of the file, and the namespace is not an element: its name is the discriminator in
  the keys. The rest of the file does not find these, nor what a callback or a block declares.
- A field of an object literal is none, not even a function there.

| Dependency kind | Category | Source | Target |
|---|---|---|---|
| `typescript.imports` | Import | the file | what is named; the file or the package for `* as` and for an import for its effects |
| `typescript.imports_type` | Import | the file | the same, for `import type`, which leaves nothing when the code runs |
| `typescript.imports_dynamically` | Import | where it is written | the file or package of `import("..")` |
| `typescript.reexports` | Import | the file | what `export .. from` hands on |
| `typescript.extends` | Inheritance | a class | the class it takes over |
| `typescript.implements` | Realization | a class | the interface |
| `typescript.extends_interface` | Realization | an interface | the interface |
| `typescript.property_type`, `parameter_type`, `return_type`, `variable_type` | TypeUse | what has the type | the written type |
| `typescript.aliases` | TypeUse | a type alias | each type it names |
| `typescript.uses_type` | TypeUse | where it is written | any other type named, and `typeof a` |
| `typescript.calls` | Call | where it is written | what is called |
| `typescript.instantiates` | Call | where it is written | the class after `new` |
| `typescript.renders` | Call | where it is written | the component of a JSX element |
| `typescript.references_callable` | Call | where it is written | a function that is named and not called, as a handler |
| `typescript.reads`, `writes` | Access | where it is written | a variable, property or enum member |
| `typescript.annotated_with` | Annotation | the class or member | the decorator |

An import of a style sheet, a picture or a data file is no dependency, since no element stands for it, and what it brings
counts as a local.

**Constructs of a flow** (`lang/typescript/flow.blood`): `if`, an `else if` and `else` as in Kotlin; `? :` is a
branch; `switch` and each `case`; every loop; `catch`; `break` and `continue` with a label; `&&` and `||`
operators; functions written in place are passed functions. `??`, `?.`, `try`, `finally` and `default` report nothing.

### `java`: language, shipped, builds on `jvm`

It reads `.java` files with one grammar.

| Element kinds | Category |
|---|---|
| `java.file` | File |
| `java.class`, `.interface`, `.enum`, `.record`, `.annotation_type`, `.anonymous_class` | Type |
| `java.method`, `.constructor`, `.initializer` | Callable |
| `java.field`, `.enum_constant`, `.record_component` | Value |

A named type can be declared in a file, a type's body, a callable, a field's initialiser and an enum constant's
arguments or body. An enum constant's body holds fields, methods and initialisers too.

| Dependency kinds | Category |
|---|---|
| `java.imports` | Import |
| `java.extends` | Inheritance |
| `java.implements`, `.extends_interface` | Realization |
| `java.field_type`, `.parameter_type`, `.return_type`, `.throws`, `.permits`, `.uses_type` | TypeUse |
| `java.calls`, `.instantiates`, `.references_callable` | Call |
| `java.reads`, `.writes` | Access |
| `java.annotated_with` | Annotation |

**What is named** (`lang/java/references.blood`):

- `new T(..)` is `java.instantiates` with the constructor as its target, or the type where none is written or the package
  stands before the name. `this(..)` and `super(..)` are `java.calls` of a constructor.
- An anonymous class extends or implements the type it is made as, and the place that makes it instantiates that type.
- `Outer` in `new Outer.Inner()`, `Outer.this` and `Outer.super` is a type use of its own.
- A plain type (`int`) is a type from outside, as `String` is. An array is the use of the type of its items.
- A pattern variable (`o instanceof T t`) is followed after `&&`, in the first branch of an `if` or `? :` that asks for it,
  after an `if` that leaves otherwise, and in the guard and body of a `case`. Elsewhere, an `else` after a negated test
  included, the name is doubted: it gives no read, and a call on it has an unknown receiver.

**Not read as names:** the elements an annotation is given by name, the constructor that an enum constant calls, the
implicit `super()`, labels, what a `module-info.java` says, and Javadoc.

**What it is told of the JDK** (`lang/java/jdk.blood`, written by `make library-data` from the pinned image): the types of
`java.lang` and nine more packages, what each takes over, and what the types that can be extended have.

**What is declared** (`lang/java/declarations.blood`):

- The package, and every import, with whether it is `static`. An import with text the grammar could not take, as
  `import module`, is left out.
- A record's components are values of the record, and its compact constructor takes them, so that writing it out keeps
  its key.
- A field for each declarator. An interface's fields are static and constant.
- A static and an instance initializer. A class without a name, told apart by the type it is made as.
- A method of an annotation type, `default` among its words when it has one. `@Override` is a word too.
- A comment before the first declaration, `@Generated` on the package or on a declaration mark generated code.
- Nothing for a lambda, a method reference, a local, a parameter, a pattern or the directives of a `module-info.java`. A
  method written directly in a file is not declared.

**What the grammar does not take,** which leaves the file faulty: an escape as a letter of a name (the name is cut),
statements before `super(..)` or `this(..)`, `import module`, and an annotation before the `...` of a variadic parameter
(the method is told without parameters).

**Constructs of a flow** (`lang/java/flow.blood`): `if`, an `else if` and `else` as in Kotlin, a label before the second
`if` changing nothing; `? :` is a branch; `switch`, and each of its rules and `case` groups but `default` alone (a
`case x:` that falls through to the next is a case of its own, `case a, b` is one); every loop; `catch`; `break` and
`continue` with a label; `&&` and `||`; lambdas are passed functions. `try`, `finally`, `synchronized`, `assert`,
`yield`, a guard and `instanceof` report nothing, and nothing an annotation is given does.

### `appsettings`: language, shipped, builds on `jvm`

The settings files that Spring, Quarkus and MicroProfile read by their names. It claims `application`,
`application-<profile>`, `bootstrap`, `microprofile-config` and `microprofile-config-<profile>` with `.properties`, `.yml` and `.yaml`, and no other file
of those extensions: they hold messages, or settings of a build, a logger or a deployment. It reads them through two
dialects, `properties` and `yaml` ([syntax-format.md](syntax-format.md)).

| Kind | Category | Sits in |
|---|---|---|
| `appsettings.file` | File | `jvm.package` (the default one) |
| `appsettings.key` | Value | `appsettings.file` |

It declares no dependency kind and sets `data_only`.

**Every file with one of these names is claimed, in any folder**, whatever it is for: also an Argo CD or Helm
`application.yaml`, a Kubernetes Secret written in a file of such a name, or Rails' `config/application.yml`. The names
of their keys are stored and their values never.

Both formats give the same kinds, the same pages and the same promise: **no value is kept**. Of a `.properties` file:

**A key's name** is what `java.util.Properties` gives, escapes and continued lines resolved, a Quarkus prefix (`%dev.`)
kept. A key that a file writes twice is two elements. Its lines are those of the property.

**No value is kept.** The parser tool writes where a key, a separator and a value stand, never their text. The language
reads the bytes of the key, the byte under the separator and whether the value starts with `=`. No value is in a name, a
signature, a note or a log line. Git's id of the whole file is stored as for every file, and is a hash of it
([security.md](security.md) "Settings files").

**What is a setting** (`lang/appsettings/names.blood`). A line of a value that lost the backslash before it is read as a
line of its own, so a part of a secret can look like a key. A line is a setting only where:

- the separator is `=`. The forms with `:` or a blank, which the format also allows, are refused;
- the name holds a letter, and only letters, digits, characters outside ASCII that can be seen, blanks, and
  `. - _ [ ] % , " ' / * $ :`;
- a name without a dot has a value;
- the value does not start with `=`, as the padding of base64 does;
- the name is at most 200 characters and holds no unbroken run of more than 24 letters and digits with two digits or
  more among them, as a token does. One digit is what names such as `OAuth2AuthorizedClientManager` have.

The worker takes from the tool only which lines hold a property. A file that has taken the parser over chooses the rest,
so the worker reads it from the file itself: where the logical lines start, as `java.util.Properties` finds them (a
comment is not continued), where the name of a line ends, that an `=` follows, and what the value starts with. The
properties of the tool are those lines, one for one; a property that is not at the start of its line is refused.

**After the first line that is no setting nothing more of the file is taken,** since what follows may be the rest of a
value. An empty setting with no dot in its name, such as `banner=`, is left out and the reading goes on. The file stays
an element. Its state is `SYNTAX_ERRORS`, which the pages call "Read in part", and `files.syntax_errors` counts the
entries that were not taken (`FileFacts.not_understood`). No page names or quotes a line. None of the 1,436 keys of the
measured projects is left out.

**What is left.** This is a guard and no proof. These are written as settings are written, and their names are stored
(`testdata/properties/corpus/remaining.properties` holds them to the word):

- the line after **any** setting whose value was broken over lines without the backslash: `app.password=Tr0ub` then
  `4dor=3xyz` stores `4dor`; after an empty one, `Tr0ub4dor=3xyz` stores `Tr0ub4dor` and `abc.def=` stores `abc.def`;
- a line pasted from an ini file: `Password=hunter2` gives `Password`;
- a key that holds a secret by design, such as a map keyed by a token, where no run of its letters and digits is long;
- a stretch of letters with fewer than two digits, however long, up to the 200 characters of a name;
- a short part of an encoded secret, or one broken by characters such as `/`, that ends in `=` and more.

**Of a YAML file** (`lang/appsettings/yaml.blood` and `places.blood`):

- **A key's name** is its dotted path as Spring flattens it: `spring:` / `datasource:` / `url:` is
  `spring.datasource.url`. A key written with dots keeps them, `"%dev":` is the prefix `%dev.` as in a `.properties`
  file, and a key that starts with `[` follows without a dot. Brackets are written around a key that is a decimal
  number without a leading zero, `[404]` or `[0]`; every other key stays as it is written (`007`, `0x1F`, `1.5`,
  `true`). A key that is null, `~` or `null` in no quotes, adds nothing, as Quarkus reads it: `cors:` / `~: true` is
  `quarkus.http.cors`.
- **Only a key with a value of its own is an element**, not each step of the path. An empty value counts. A list of
  plain values is one key, `x`, not `x[0]`, `x[1]`; a map in a list gives `routes[0].id`, and a list in a list is
  `x[0]`. A list that has both gives `x` and the keys of its maps. A list in brackets, `x: [a, b]`, and `x: []` or
  `x: {}` give `x` too, on one line or several.
- **Several documents** give the keys of each. A document for a profile (`spring.config.activate.on-profile`) changes
  no name, so `server.port` of two documents is two elements of one name, as a key written twice is.
- A key's lines run from the key to the last line that its value writes on.

**Two readers have to agree.** The tool's tree says what holds what. Where a key can stand the worker reads from the
file itself (`places.blood`): it follows the columns of blocks, and steps over blocks of text (`|`, `>`), values in
quotes or without them that run over several lines, and comments. A key of the tree has to be the next key that the
worker found, at the same byte, or nothing from there on is taken. So a tool that a file has taken over cannot make a
line inside a value into a key; it can only join real keys wrongly. A key is followed by `:` and a blank or the end of
its line, and starts after the indentation or `- `.

**Brackets** are read for where they end and for nothing else: brackets and quotes are counted and no key is taken
between them. A list that holds a map, an anchor, an alias or a tag is passed over and counted, and so is a map that is
not empty. The reading goes on after the closing bracket where only a comment follows it. A quote or a bracket that does
not start an entry (`[a'b]`), a second `:` in one entry, and brackets that never close stop it from the line of the
key that holds them. A list in brackets that is itself an entry of a list is passed over. The grammar is stricter than
SnakeYAML here: a line between nested brackets, the closing one too, that stands left of its key is an error to it,
often one that costs the whole file.

**Where the reading stops.** Nothing is taken from the first error or missing node of the grammar on, nor what the
damaged part encloses, nor from a line that the worker's own reading does not know: a tab in the indentation, a `: ` in
a value without quotes, a line indented as no block is, quotes that never close, `?`, a directive, a list or a single
value at the top of a document, more than 64 blocks one inside another, bytes that are no UTF-8, a line that holds
U+0085, U+2028 or U+2029 (SnakeYAML ends a line at them), and a line at a key's own column after its block of text had
no line (`cert: |` and then `abc: d` beside it is what a paste that lost its indentation looks like; an empty block at
the end of a map is read). The file says "Read in
part", and `files.syntax_errors` is 0, which the pages show as entries that cannot be counted. The grammar sometimes
makes a fault of everything from the start, as around a block of text whose indentation is broken; then nothing is
taken at all. A key or a list before the damage that runs into it is listed only where it shows a value before it: on
the key's own line, or in an entry of the list. In a damaged file a list that holds only
lists or maps can still come out as a setting. It follows YAML 1.2 and is stricter than SnakeYAML in places: `\$` in double quotes, which Gradle's
`expand` wants, is an error, and ends Komga's two settings files there.

**What is not followed** is counted and gives no element: anchors, aliases, merge keys, tags and maps in brackets. One
that ends on its line is passed over (`x: *a`, `<<: *a`, `x: {a: b}`, `x: &a b`). Under an anchor or a tag, something
under it or running on stops the reading (`defaults: &d` with a block, a bracket that closes on a later line), as does
a key written with `?`. A name with a character no property name has, or that holds what looks like a token
or is over 200 characters, is left out with all under it, counted, and the reading goes on: unlike a line of a
`.properties` file, it says nothing of where values end. The name is checked as a whole, and has to have a letter.

None of the 34 real YAML files measured has any of what is not followed. Aleph lists the same keys with the same lines
as SnakeYAML 2.4 for them, 910 of 917; the seven others are placeholders such as `<fill-in-the-name>`, which are no
names. On 600 made files it lists no key that SnakeYAML does not read, and what it does not list has a `#` in its name
or no letter in it.

**What is left of a secret in a YAML file.** By the rules of YAML these are keys, and their names are stored
(`testdata/yaml/corpus/remaining.yaml` holds them to the word):

- a line of a block of text or of a longer value that lost its indentation and reads `key: value`, after at least one
  line of the block that kept it: `cert: |` / `  {` / `CANARY-k3y: CANARY` stores `CANARY-k3y`, also where the file
  breaks further down. So does such a line at a column left of the key's, with no line of the block before it:
  `m:` / `  cert: |` / `CANARY-k3y: x`;
- the line after a setting whose value was broken by hand: `password: Tr0ub` / `4dor: x` stores `4dor`, and under
  `db:` the line `  Tr0ub4dor: 3xyz` stores `db.Tr0ub4dor`;
- a value written on the next line that reads as a map: `password:` / `  hunter2: x` stores `password.hunter2`;
- a key that holds a secret by design, and a stretch of letters with fewer than two digits, as in a `.properties` file.

A parser that a file has taken over chooses the numbers in the names of list entries. It holds that file alone, since
each settings file has a run of its own, so it can put no other file's bytes there.

**Its history** is that of whole files. A file of data is compared with nothing: it changed where its content did,
comments and layout included, and the whole file is the only piece of it (`apps/aleph-worker/readings.blood`,
`add_data_files`). Keys have no history of their own.

### `rust`: test data only, its own root

In the table, an **item place** is a file, a module, a function, a `const` or a `static`.

| Element kinds | Category | Sits in |
|---|---|---|
| `rust.cargo_package`, `rust.crate` | Module | the package at the top, the crate in a package |
| `rust.module` | Namespace | crate, module, file, function |
| `rust.file` | File | crate, module |
| `rust.struct`, `.enum`, `.union`, `.trait` | Type | item place |
| `rust.type_alias` | Type | item place, impl, trait |
| `rust.impl` | Extension | item place |
| `rust.function`, `.macro` | Callable | item place, impl, trait |
| `rust.const`, `.static` | Value | item place, impl, trait |
| `rust.field` | Value | struct, union, variant |
| `rust.variant` | Value | enum |

| Dependency kinds | Category |
|---|---|
| `rust.imports`, `.reexports` | Import |
| `rust.implements`, `.extends_trait` | Realization |
| `rust.extension_of` | Extension |
| `rust.field_type`, `.parameter_type`, `.return_type`, `.bound_type`, `.uses_type` | TypeUse |
| `rust.calls`, `.instantiates`, `.invokes_macro` | Call |
| `rust.reads`, `.writes` | Access |
| `rust.derives`, `.annotated_with` | Annotation |

Rust has no `Inheritance` kind. It declares no external kinds yet.

- `rust.implements` has the `impl` block as its source, because that is where it is written. The type is the target of
  the block's `rust.extension_of`, so a measure about types joins the two.
- A `derive` gives `rust.derives`, the annotation, and also `rust.implements` from the type to the trait, with origin
  Synthesized (planned).

### `spring` and `jakarta`: endpoints, shipped, on `java` and `kotlin`

| Element kind | Category | Sits in |
|---|---|---|
| `spring.endpoint`, `jakarta.endpoint` | Callable | the handler: `java.method`, `kotlin.function` |

An endpoint is one request method and one path that a handler serves, named `GET /orders/{id}`. It has a page, a key
and a history inside its handler, and no code: complexity and fan are the handler's, and its changes are the
handler's said again (`frequency.blood`; the API lists the handler's commits), ranked among no hotspots. The key
holds the name, so when a path that was not read is followed, the endpoint's key changes once: saved links to it
stop working and a comparison across the upgrade shows it gone and new, while its history, its handler's, stays. The shared part is `framework/routes`.

| | `spring` | `jakarta` |
|---|---|---|
| The class | `@RestController` or `@Controller` | `@Path` |
| The method | the first of `@GetMapping`, `@PostMapping`, `@PutMapping`, `@DeleteMapping`, `@PatchMapping`, `@RequestMapping` | `@GET`, `@POST`, `@PUT`, `@DELETE`, `@PATCH`, `@HEAD` or `@OPTIONS`, the first |
| Path | each path of the class's `@RequestMapping` with each of the method's; a `/*` or `/**` that ends the first is left out | the class's `@Path` with the method's |
| Request method | those of the class and of the method together; none written is `ANY` | the annotation |
| Packages | `org.springframework.web.bind.annotation`, `.stereotype` | `jakarta.ws.rs`, `javax.ws.rs` |

- **Only a class that is not abstract** has endpoints. An interface with the same annotations may as well describe the
  requests that a program sends, as every such interface with Jakarta's does in the projects measured.
- **What is kept of a path** is in `path.blood` ([security.md](security.md)): names of variables without their patterns,
  names of placeholders without their defaults. `…` stands for a part that is not read: a name that is not followed
  (below), an expression, or a text that is no path.
- **A path that is written with a name** is read where the name surely means a constant, of the same file or another
  one, in Java and in Kotlin and from one to the other (step 2b of "A framework and the numbering"): by an import, a
  static import, a wildcard, the same package, or a class around or above. The constant is, in Java, a field that is
  final, or of an interface, of type `String`, and in Kotlin a `const val` at the top of a file, in an `object` or in
  a companion; it has its text where it is declared, alone or put together with others, and what it all comes to is at
  most 256 bytes. A template that only such constants are put into (`"$BASE/x"`) is put together like the rest. A
  `val` without `const`, a template with anything else put in and a constant imported under another name are not
  read. `…` stands for it where the platform does not link the name exactly and alone, where a name stands
  inside the body of a class that takes over a type from outside, or one that cannot be told apart, as one that two
  declarations may be (a member of that type may be meant: a bare name is
  read only if that class or one inside it declares it, a qualified one only if one of them declares its first name;
  in Kotlin a companion that takes over such a type counts as its class doing so; the annotations of a Java class
  itself are outside its body), where the file that declares it has a syntax error or cannot
  be read again, where constants name each other in a circle, and past the bounds: 1,024 files with such a path, 4,096
  constants held or asked, 1,024 files of constants in a round, four constants deep in one file, and three constants of other files one after another. So a path may name
  a constant that takes its text from one of a second file, which takes it from one of a third; a fourth is never
  followed, whatever the files are called. The revision counts the files that a bound or a failed reading kept from
  being followed (`PATH_CONSTANTS_CUT`), with two exceptions that leave `…` and are not counted: a path or a constant
  over 256 bytes, and more than four constants one inside another in one file.
- **A class with no mapping of its own that takes something over** has paths that start with `/…`: Spring takes the mapping
  of a type above it, which may be in any file. Of the 703 endpoints of Spring measured 14 are so,
  nine of them in a class whose interface the build generates.
- **Bounds:** at most 32 endpoints on one declaration. Equal names on one handler are one.
- **Not followed:** handlers in interfaces and abstract classes, and those a class takes over; annotations of the program
  that carry one of these; what goes before every path (`server.servlet.context-path`, `@ApplicationPath`,
  `quarkus.rest.path`); a Jakarta method with `@Path` alone, which hands on to another resource; `params`, `headers` and
  media types, so two handlers may have endpoints of one name; routes that code puts together (`RouterFunction`;
  Ktor's are below), Quarkus' `@Route`, `@MessageMapping` and GraphQL.

### Paths handed on

A path may be written in parts that stand in different files: what a function is handed by the places that call it,
what a function puts around the function that it is handed, what a function makes of a type that it is handed, and the
text of a class under that of another. One mechanism of the core holds all of them (`core/handed.blood`) and knows no
framework. A file that is read again answers `Toolbox.follow` with its leads, its **sites** (a place that hands a
function what stands around it, `Site`) and its **shares** (what a function or class of it is to the paths of others,
`Share`). A lead whose path needs another file keeps its parts (`Lead.pending`). When every file has been read,
`Joining.finish` puts the paths together. A method is a part of a path (`PathPiece.Method`), so that a site and a
share say it at their place: a lead with no word of its own takes the one said nearest to it, one lead for each that
differs, `ANY` where nothing says one, and `…` where what stands around is not known, as then one may be said there. A
function is handed by position, as what it is called on or as one of its parameters; an argument passed by name may be
any parameter's, so that each then also has a path that is not read. `Share.Passes` says what a function puts around
the function it is passed last, and how many parameters it has: where that function is passed as another argument
nothing is known. A lead may depend on its function being given to one that takes such a function (`Share.Takes` or
`Share.Passes`, `Pending.taken_by`); else it is counted. A call whose meaning is not told may be counted by its name
(`Pending.made_as`): only where a function of the repository of that name makes something of a type that it is handed.
So one lead becomes one for each path, or none where it is a call of a function that turns out to make nothing. No file
is read a further time for it, and nothing depends on which file was read first.

- **Bounds:** 32 paths handed to one function and 32 paths of one lead, the first in their order; 8 functions and
  classes one inside another; 256 sites held of one function and 4,096 functions that sites are held of. Functions that
  call each other are gone through once. What a bound or a circle keeps from being read is counted in a note: a path
  that starts with `/…` for it, or paths left out.
- A site in the code of a test hands nothing to other code.

### `ktor`: endpoints, shipped, on `kotlin`

| Element kind | Category | Sits in |
|---|---|---|
| `ktor.endpoint` | Callable | the function that the route is written in: `kotlin.function` |

A route of Ktor is a call, so a file that imports from `io.ktor.server.routing`, `io.ktor.server.resources` or
`io.ktor.resources`, by a name or by `*`, is read twice. The first reading gives a lead with no name for each call
that may serve a route, and the join reads the file again and asks the platform what each call certainly means.

- **What is an endpoint.** A call of `delete`, `get`, `head`, `options`, `patch`, `post` or `put` that certainly means
  the function of Ktor's routing or resources, that is made on a route, that declares a route and is given what serves
  it; and a `handle`. Its path is in the call or in the `@Resource` class of its type argument.
  - **A written receiver** is `this` or a value whose written type is certainly Ktor's `Route`, `Routing`,
    `RoutingRoot` or `RoutingNode`. The platform links a member of a type from outside to a verb that the file
    imports, so the call alone does not show it: `row.get("id")` on a `JsonObject` is nothing. It names such a call by
    the type (`Route.get`), which is read as the verb. Where the type of what is written before is not known and the
    call is given a function, it is counted. A route on a value that is a route (`route.get("/y")`) has `/…/y`.
  - **With nothing or `this` before it** the call is made on what the nearest function around it receives, and an
    import of a verb also covers `put("key", value)` on a map. So it is a route only where that function is certainly
    one of a route: it is given to `routing`, `route`, `method`, `resource`, `authenticate`, `rateLimit` or what only
    chooses requests, to `with`, `apply` or `run` of a certain route, or to a function of the repository that takes a
    function on `Route` last; or the call stands in a function on `Route` (blocks of Kotlin that bring no receiver and
    local functions without one change nothing). In what serves a request nothing is made. Anywhere else, as in
    `buildMap`, `buildJsonObject`, `apply` on a map, a function that is given to no call, or a function of the program
    that takes a plain block, the call is counted and nothing is made, so that no key of a map becomes a path.
  - **`this` with a label** that is handed to a function (`register(this@api)`) is what is here only where the label
    names the nearest function that may receive something; else what is handed it gets a path that is not read. A verb
    written on `this` with a label (`this@route.get("/x")`) makes no endpoint: the platform does not tell what it
    means, and it is counted where the label names what is nearest.
  - **Served:** a function is written after it, or it is given two things in the parentheses and the second may be
    what serves: a function reference, a function written there, or a value whose written type is a function (also
    `RoutingHandler` and `PipelineInterceptor`). A text, a number, a template, `this` and a value of another written
    type are not, so `put("key", 1)` on a map is nothing. A name or a call whose type is not written makes an endpoint
    only where no receiver further out may have a function of the name: that of a function written for a call that
    is not known or of a collection's block, a function on another type, or a class that takes over another; else it
    is counted. A typed route may be given its one handler. A call on a route with one argument that is no text is
    counted, as it may be the handler. More than one argument before the function, or more than two in all, is
    counted: a function of the program with the name of a verb may put the route elsewhere.
- **`handle`** is a member of a route, so it is Ktor's where the function right around it is given to a call that is
  certainly `route`, `method`, `resource` or `routing`, or brings a certain route: the member comes before every
  other function. Not where another function stands between (`forEach`), where one of the name is declared inside,
  or with a type argument. Its method is the one said nearest around it, also at the places that hand the path on and
  by a wrapper; `ANY` where nothing says one, and `…` where what stands around is not known (`… /hook`).
- **Name.** `METHOD /path`, from what stands around the call: `routing` is the root, `route` adds a path and may say
  the method, `method` says it, `resource<T>` adds the path of the class; `authenticate`, `rateLimit`, the calls that
  only choose requests and the blocks of Kotlin that bring no receiver add nothing. At the top of the function stands
  what the function is handed. Where the route is certain and its mounting is not known, the path starts with `/…`.
- **Typed or plain.** A function of resources with one type argument and empty parentheses, or with its one handler in
  them, takes the path of the class. Of the routing only `post`, `put` and `patch` take a type argument, that of the
  body (in 2.3.13 and 3.6.3, the versions read). So `get<Users>`, `delete`, `head` and `options` with one are typed
  routes where the file imports `resources`, also where it names the routing's verb; where it does not, the path is
  `…`. One without a type argument whose function declares what it takes
  (`get { users: Users -> }`) has `…`. Where a file imports both `routing.get` and `resources.get` by name, and so
  for each verb, the shape decides which is meant: a path in the parentheses, or nothing to say a class, is the
  routing's. A verb, `route` or `routing` imported under another name is read as what it is.
- **What a function is handed.** A route in a function on `Route` or `Routing` (`fun Route.users()`) has one endpoint
  for each different path and method of the places that call it: a call of it with nothing or `this` before it, in a
  route. The same holds for `with(route) { .. }` on a parameter of type `Route`, where the places are the calls that
  pass `this` at that parameter's position (`routes.register(this)`). Constructors and other calls in routes are
  noted too, and read by no one.
- **A wrapper** is a function of the repository whose last parameter is a function on `Route`
  (`fun Route.heavyReads(build: Route.() -> Unit)`), given after the parentheses. It adds what its body puts around
  that parameter, where the body uses it once: by calling it with nothing or `this`, or by passing it last and not by
  name to `rateLimit`, `route` or another wrapper, inside the function's own route or `routing`. The name never says
  anything. One that is not proven so gives `/…`. What it puts around may also be a method alone
  (`method(HttpMethod.Post) { build() }`). Passed to a wrapper as an argument that is not its last, by position or by
  name, the function gets `/…`: what that one puts around is proven of its last only.
- **A helper that passes its type on** (`inline fun <reified R : Any> Route.reportGet(..) { get<R> { .. } }`) makes an
  endpoint at each place that calls it, with the method of its verb and the path of the class that the call gives, on
  the lines of the call and under the function that it is written in. Where the call gives the type only by the
  function written after it, the path has `…`. The verb inside the helper is none. The body has exactly one verb call
  typed by a type parameter of the helper, in the helper's own route; else no endpoint is made, and the calls are
  counted.
- **Resource classes** are read across files: the parent is the property whose written type is a resource, wherever it
  is declared. A property with a getter and no value, a delegated one and one with `@Transient` of
  `kotlinx.serialization` is none. A class with two, with a property whose type is not told or is another name of a
  type (`typealias`), with a parent in a file that was not read, or that takes over a class, starts with `/…`. So does
  one with a property that may name a parent and is marked `@Transient` where it is not told which one is meant, as
  under an import of all of the serialization. A path
  of `@Resource` or of a call may be a constant of another file.
- **Where it is.** Under the function that the route is written in, over the lines of the call with what it is given.
  The evidence is `get()` or `@Resource, get()`, and at a call of a helper `@Resource, reportGet()`. Equal names in one
  function are one.
- **Not made.** A call that is not certain to be Ktor's is counted, and so is a route that stands in no function
  (`val routes: Route.() -> Unit = { .. }`, an `init` block, `embeddedServer(..) { routing { .. } }` at the top of a
  file). So is there, and in a function that no call is given, a call of a function of the repository that may make
  an endpoint of a type. One that means the program's own makes nothing of itself. Static serving makes no endpoint.
- **The application.** What is written after `embeddedServer(..)` receives the `Application`, also under imports of
  all, and `module = Application::module` is a function like any other. In what `testApplication` is given, `routing`
  and `application` are its own members, and are read as such where the platform names neither.
- **Paths** are kept as `framework/routes` keeps one, and its rule for a router that marks a name that may be left out
  (`path_of_marked`) also keeps the `?` of `{id?}`; `{path...}`, `{...}` and `*` are kept as written.
- **What gives `/…` or nothing, without a count of its own.**
  - A function that no place calls in a route, or only a test does: `/…`. So are a function that is only referred to
    (`::login`), a call with something else before it than `this` (`other.users()`), a call that the platform does not
    link exactly, and a site in a file that has a syntax error or is over the bound of files. Where other places are
    found, their paths are the only ones shown.
  - A helper that nothing calls, or that is called with something before it, makes no endpoint.
  - A verb on a value of another type, on a route without a handler, or inside what serves a request, is no endpoint.
- **Not followed yet:** a route on a parameter of type `Route` (`route.get("/x")`) has `/…`; a `handle<T>` of
  resources, and a `handle` that stands in the body of a function on `Route` with no function around it (counted).

### `jakarta`: tables, shipped, on `java` and `kotlin`

| Element kind | Category | Sits in |
|---|---|---|
| `jakarta.table` | Value | the class that maps it: `java.class`, `kotlin.class`; a join or collection table the field or getter that names it: `java.field`, `java.method`, `kotlin.property` |

It is a table (`table`). `jakarta.joins` refers to one (`RefersTo`), `jakarta.reads_table` reads one and
`jakarta.writes_table` changes one ([What a dependency does to a table](#what-a-dependency-does-to-a-table)).

A table that a class is mapped to, named as the code writes it. It has a page, a key (`<class key>|@jakarta.table:<name>`)
and the history of what holds it, and no code: no size, complexity, fan or place among the hotspots. At the level of
declarations and above it counts for what holds it. The mapped class is no element of its own: it is counted already.
A table that no class maps has none, and two classes mapped to one name give two elements. The annotations are those of
`jakarta.persistence` and `javax.persistence`. Which text is a name, and what a class is called once compiled, it shares
with `exposed` (`framework/tables/name.blood`).

| Written | Result |
|---|---|
| `@Entity` with `@Table(name = "orders")` | Table `orders` in the class, on the line of `@Table` |
| `@Entity` with no `@Table`, or one without a name | Table named as the entity: a literal `@Entity(name = ..)`, else the class, `Outer$Inner` for one inside another. Only where no type above the class is mapped |
| `schema`, `catalog` | Part of the name, `catalog.schema.name`; `…` for one that is not read |
| A name in backticks, `\"..\"` or `[..]` | The quotes are dropped |
| A name that is a constant, a concatenation or, in Java, a text block | No element; counted in a note |
| A name with an ASCII character other than letters, digits, `_`, `$` and `-`, with one that cannot be seen, or over 128 bytes | No element; counted. It may be no name |
| `@SecondaryTable`, also repeated | One element each, in the class |
| `@SecondaryTables({..})` | Java: each listed one is read, as a repeated one. Kotlin, where those inside are calls: not read |
| `@JoinTable(name = ..)`, `@CollectionTable(name = ..)` | Element in the field, getter or property, also in a class that has no table |
| A join or collection table without a name | None |
| `@MappedSuperclass`, `@Embeddable` | No table of their own. The relations written in them join as any other |
| A class below a mapped one, without a table name | None; counted. Whose table it is depends on the strategy of the one at the top |
| A class below a mapped one, with `@Table(name = ..)` | Made. In a single-table hierarchy Hibernate 7.4 refuses such a class, so no program that starts has it |
| `@Entity` with a `@Subselect` | None |
| An abstract class with `@Inheritance(strategy = TABLE_PER_CLASS)` | None; counted. Hibernate makes tables only for the classes below it |
| No `@Table` found on a class with 32 annotations or more, those inside others included in Java | None; counted. The one that names the table may be among those that are not told |

- **The evidence** names what the table rests on: `@Entity, @Table`; `@Entity` alone where no annotation names any part
  of it; `@Entity, @SecondaryTable`; `@ManyToMany, @JoinTable`; `@ElementCollection, @CollectionTable`.
- **A `@Table` that names nothing** is passed over, so that Hibernate's annotation of the same name beside Jakarta's
  changes nothing. One of another framework that writes `name`, `schema` or `catalog` leaves the class with no table.
- **Naming strategies.** Hibernate's default and Quarkus keep the written name. Spring Boot's default turns `OrderItem`
  into `order_item`, written names included. The strategy is a setting's value, so the element is named as written, and
  nothing is matched by name.
- **Bounds:** at most 16 tables on one declaration. Equal names on one holder are one.
- **Not read:** `@Inheritance` but for the row above, `@Column`, what `@JoinColumn` is given, `@MongoEntity`, Spring Data's `@Document` and its
  own `@Table`, `orm.xml`, constants, and SQL migrations.

| Dependency kind | Category | From | To |
|---|---|---|---|
| `jakarta.joins` | Wiring | the field, getter or property with the relation | the table of the other class |

The ORM connects the two when the program runs, and the name of the table is not written at the field, so it is wiring.
The type that is written joins the two classes already: new is the kind, the direction from the side that says how they
are joined, and the table as what is reached.

- **Which relations:** `@ManyToOne`, `@OneToOne`, `@OneToMany` and `@ManyToMany`, of either package, sure or possible.
  The note holds the relation, then `@JoinColumn` or `@JoinTable` where one stands beside it. The line is the relation's.
- **Which classes:** those of the written type of the field, getter or property, with all its arguments, so the items of
  a `List<Pet>` and both sides of a `Map<Key, Value>`. A Kotlin property that writes no type gives the types that its
  value writes as type arguments (`mutableSetOf<Tag>()`); one made by a constructor (`= Owner()`) gives nothing. What a body names is no relation.
- **Which table:** the class's own, never a secondary table of it, nor the join or collection table that a field inside
  it names. One table is as sure as the annotation and the type are; of several, each is possible; more than 8 give no
  row, and the revision counts it (`JOINS_CUT`), as it does past the bounds of the rows of a file.
- **Not found:** a class of the repository with no table is listed with the unresolved names, under the name that the
  type writes. That is also a class below another whose table it shares, and a map's key that is an `@Embeddable`. An
  enum, an interface and a type from outside are passed over.
- **Not followed:** a relation that gives `mappedBy`, the inverse side, which the other side tells; one that gives
  `targetEntity`, since the written type may then lead to another table. Neither gives a row, and neither is counted.
- **Fan numbers** do not change by these rows: a table is no counterpart ([model.md](model.md)).

### `exposed`: tables, their joins and what reads and writes them, shipped, on `kotlin`

| Element kind | Category | Sits in |
|---|---|---|
| `exposed.table` | Value | the object that declares it: `kotlin.object` |

It is a table (`table`). `exposed.joins` refers to one (`RefersTo`), `exposed.reads_table` reads one and
`exposed.writes_table` changes one ([What a dependency does to a table](#what-a-dependency-does-to-a-table)).

A table that an object of Exposed declares, named as the code writes it, or as Exposed names one that is handed no name.
It has a page, a key (`<object key>|@exposed.table:<name>`) and the history of its object, and no code, as a table of
`jakarta`. The object is an element of its own already, so names in code lead to it and not to the table. Two objects of
one table name give two elements. Only Exposed 1 is known (`org.jetbrains.exposed.v1`).

**Which object is one:** one right below `Table`, `IdTable`, `IntIdTable`, `UIntIdTable`, `LongIdTable`,
`ULongIdTable`, `CompositeIdTable` or `UuidTable` of `org.jetbrains.exposed.v1.core` (`.dao.id`), or
`dao.id.java.UUIDTable`. The platform says what the written name means, as for an annotation, and it is asked only where
that name, after an import alias, ends as one of these does. Under `import org.jetbrains.exposed.v1.core.*` `Table` is
known; an id table imported only by `dao.id.*` is not, since no list says what that package declares, and the object is
counted as unsure. None of the three projects measured imports it so.

| Written | Result |
|---|---|
| `Table("orders")`, `IntIdTable(name = "orders")` | Table `orders` in the object, on the line of the supertype. What is handed beside the name is not read |
| `Table("metrics.item_stage")` | The name with its schema, and a database before it: at most three parts, each a name by the rule of `jakarta` |
| `UIntIdTable()`, `IntIdTable("")`, `IntIdTable(columnName = "key")` | Exposed's own name: the compiled name of the object, what follows its first `$`, without a `Table` at the end. `UserService.OrderTable` is `Order`, `UserService.Inner.Deep` is `Inner$Deep` |
| No name, for an object inside a function, a property or an object written in place | No element; counted. The compiled name is not written |
| A constant, a template, a text that is no name, more than three parts | No element; counted in a note |
| A class, an anonymous object, a companion object, `Users.alias("u")` | None |

**Through a class of the repository.** `object Audit : EventLogTable("audit", ..)` is a table where the class right
above it takes a name: a class directly below one of the types above that hands a parameter of its constructor on as it
is (`EventLogTable(name: String, ..) : UIntIdTable(name)`). The table is then named by what the object hands at that
place, and by Exposed's own name where that is `""`.

| Case | Result |
|---|---|
| What stands at the place is no literal name, is passed under a parameter's name or after one that is, or is not passed | No element; counted |
| The class hands on a fixed text, nothing, a text put together, or a value that is no parameter of its own | None, and no count |
| The class has a second constructor, a `vararg` before the parameter, or a parameter called `value` | None |
| A class between the two (`Middle(name) : EventLogTable(name, ..)`) | None |
| An interface written before the class | Changes nothing |
| A class of the repository named as a type of Exposed is, such as its own `Table` | None; counted with those whose names are the repository's own |

A file cannot see another file's constructor, so each side gives a lead (`core/leads.blood`): the class one that says
which place it `takes`, which becomes no element, and the object one with what it has `handed` up. The join puts the two
together by the first type above the object that is no interface (`types_of`).

- **The evidence** is the supertype as written with `()`: `UIntIdTable()`, `EventLogTable()`. A supertype whose name has
  a letter outside ASCII is no name of that form (`names_only`), and no table is made there.
- **Not read:** columns, `override val tableName`, classes that are tables, DAO classes, the packages of Exposed before 1,
  constants, and SQL migrations.

| Dependency kind | Category | From | To |
|---|---|---|---|
| `exposed.joins` | Wiring | the property, or other declaration, that writes the call | the table of the object that is named |

Exposed connects the two when the program runs, and the table is not named there but the object, so it is wiring. The
name in the code reads the object already: new is the kind, and the table as what is reached.

- **Which calls:** `reference`, `optReference` and `references`, where every way the name is meant is a function from
  outside under `org.jetbrains.exposed.`. A function of the program of one of these names joins nothing. The note is the
  function's name with `()`.
- **Without a link.** No file has to import a function that its object takes over, so where only names are imported the
  platform links `reference` to nothing. It is then Exposed's for certain where it gives a property of a table object
  its value, alone or with calls after it: a function of the program would have been found, and Kotlin looks at what the
  object takes over before it looks at imports. A class right below a type of Exposed counts as such an object, and its
  columns are told once, at the class.
- **Only likely** (candidate): a call that an import explains but another receiver may answer first; one for a property
  whose value is not known to start with it, as with a written type; and `references` after a column, whose type is not
  known. In a lambda that is passed to a call, in a function and in a property of another type (`val Form.x`) a
  call without a link tells nothing; in a lambda that is itself the value, it is only likely.
- **Which argument:** the first of `references`, the second of the others, taken by its place. A call that passes the
  column's name under `name` is not read.
- **Which table:** that of the object that the argument names, or of the object that declares the property it names, a
  column. For a column that the object takes over, as `Users.id`, it is that of the object the name is written after;
  for `reference` and `optReference` only where the column is from outside, since a property of the program there may
  hold a table of its own. A link that only says what holds a name, as that of `Users.id` to `Users`, is not taken for
  what the name is. A type alias of a table object is that object ("A second name" below).
- **Not found:** an object with no table is listed with the unresolved names, under the name that is written. A
  parameter, what `Users.alias("u")` of Exposed made, a column named without its object and a call are passed over
  without a word.
- **Not built:** `foreignKey`, DAO classes, and a table that is handed to a table class of the repository, which only
  reads the object.
- **Fan numbers** do not change by these rows: a table is no counterpart ([model.md](model.md)). The one case where they
  do is a second name, below.

| Dependency kind | Category | From | To |
|---|---|---|---|
| `exposed.reads_table` | Access | the function, or other declaration, that writes the call | the table that a statement or a join reads |
| `exposed.writes_table` | Access | the same | the table that a statement changes |

They come from the statements on table objects and from plain SQL, both below. The name in the code reads the object already. These rows say whether its rows are read or changed, so a place that
runs a statement counts twice in the weight of a link between groups: once for the object and once for the table.

| Call | Reads | Writes |
|---|---|---|
| `select`, `selectAll` on a table | the table | |
| `insert`, `insertAndGetId`, `insertIgnore`, `insertIgnoreAndGetId`, `insertReturning`, `batchInsert`, `batchReplace`, `batchUpsert`, `replace`, `update`, `updateReturning`, `upsert`, `upsertReturning`, `deleteWhere`, `deleteIgnoreWhere`, `deleteAll`, `deleteReturning`, `mergeFrom` on a table | | the table |
| `join`, `innerJoin`, `leftJoin`, `rightJoin`, `fullJoin`, `crossJoin` | the table it is called on and the one written first, once for each such call | |
| `joinQuery` | the table it is called on | |
| `select`, `selectAll` on a join | nothing more: the joins told it | |
| `update` on a join | | every table of the join, each as possible: a join does not say which |
| `delete(T)` on a join | | `T` |

- **Which statement calls:** every way the name is meant is a function from outside under `org.jetbrains.exposed.v1.`.
  They are extensions, so a file imports them. A function of the program of one of these names, a member of a table
  class of the repository included, reads and writes nothing. Where such a link is not exact, the row is a candidate,
  unless what the call is on, or joins to, is certainly a table object.
- **Where the package is imported whole** (`org.jetbrains.exposed.v1.r2dbc.*` or `jdbc.*`), the platform does not link
  the name: it leads to the table object and no further. Where the object declares nothing of the name, it is
  then Exposed's. Another library that is imported whole and extends a table with the same name is not told apart.
- **Which joins:** a member of a table or of a join, which the platform links to the object it is called on and no
  further, or to Exposed's join. It is Exposed's where one of the joins leads to Exposed's, or the innermost is called
  on a name that is certainly one table object. A function of the program of one of these names is no join. At most 8
  joins are followed from one call. An `update` of more of them misses tables, and the revision counts it
  (`STATEMENTS_CUT`), as it does past the bounds of the rows of a file.
- **Which table:** the object that is named before the dot, or written first in the join. A local `val` that is given
  the object or a join is followed, as the names are. An object with no table is listed with the unresolved names
  where the call is known to be Exposed's. It is passed over where nothing says so: the statement's package is imported
  whole, or the object is the first of a join. A type alias of a table object is that object ("A second name" below).
- **Not followed**, each without a word: a receiver that is not written (`with(Users) { selectAll() }`, a function of
  the table object) or is `this`, a function that is imported under another name, what Exposed's `alias("x")` made, a
  parameter, a property that holds a table or a join, the other table of a join that is called on one of these or on an
  object with no table, `mergeFrom`'s source, `exists`, and the DAO classes.

**A second name** (`exposed/aliases.blood`). Kotlin code may give a table object another name, as
`private typealias Rows = Service.Table`. Wherever the plugin asks which table a name means, in a statement, in a join
and in a column that refers to a table, such an alias is the table. This is not Exposed's `Users.alias("u")`, which
makes a second table for one query and is not followed.

- **What it stands for** is where the name that it is written with leads (`kotlin.aliases`), through further aliases,
  at most 8. A circle of aliases stands for nothing. The alias may be in any file: for one of another file the join asks
  the platform what the written name certainly means (a lead that makes no element, `core/leads.blood`), so the order of
  the files does not matter.
- **How sure** a row is: as the weakest link on the way. An alias of another file whose written name is not certainly
  one declaration gives no row.
- **No table:** an alias that takes type parameters, one written with type arguments or `?`, one of a function type and
  one of a class. An object with no table behind an alias is listed with the unresolved names, under the alias's name.
- **What comes first:** a local object, a local class or a parameter of the alias's name, as the platform says.
- **The alias itself** reads and writes nothing: the rows, with their lines and evidence, are those of the code that
  uses it.
- **Fan numbers:** code that names a table object only by a second name reads the alias and not the object. By these
  rows the declarations around the code and around the table become counterparts, as with plain SQL.

**Plain SQL** (`exposed/texts.blood`). Code on Exposed puts long SQL together from functions and constants and runs it
somewhere else, so a text is read wherever it is written, and its rows start at the declaration that holds it: the
function that returns it, the constant, or the function that runs it.

| The text | Row | Evidence |
|---|---|---|
| one whole statement, given to Exposed's `exec` where it is written, or as a `val` or constant of the file | exact | `exec()` |
| any other that reads as SQL | possible: nothing shows that it is run | `SQL()` |

- **Whose `exec`:** the one that the platform links to Exposed for certain. Or, where it leads to nothing else, one on
  `TransactionManager.current()`, or with nothing before it in a transaction: what is around it first and has a
  receiver is a block of `transaction`, `suspendTransaction` or another such function that the file imports from Exposed,
  or a function that adds to one of Exposed's transactions (`fun R2dbcTransaction.x()`). Blocks of some functions of
  Kotlin that bring no receiver are passed over (`forEach`, `let`, `use` and so on, a list). In any other block, as in
  `client.apply { exec("…") }` or a wrapper of the program (`dbQuery { exec("…") }`), the row is possible only.
- **Which table:** only one that an object of Exposed declares, found as for every query ("From a name to a table").
  Main code means no table of a test where another has the name. A name that no table has is listed with the
  unresolved names only for a text that is run for certain and that nothing is put into: any other may be no SQL at all,
  or hide in a value where a comment starts.
- **Once:** where the declaration reads or writes the table for certain, or another framework told it, no possible row
  is added. SQL for JDBC with a value in it, which `jdbc` refuses, is told here as possible.
- **Fan numbers:** as for the queries written as text, the declarations around the text and around the table are
  counterparts.
- **Not read:** SQL of Java code, of annotations and of files that the parser did not take whole; a table whose name
  the program puts in; a second statement after `;`; functions of the program that build SQL from a table object.

### Queries written as text: `jakarta`, `spring` and `jdbc`, shipped, on `java` and `kotlin`

| Dependency kind | Category | From | To |
|---|---|---|---|
| `jakarta.reads_table`, `spring.reads_table`, `jdbc.reads_table` | Access | the function, or other declaration, that writes the call; for `@Query` the method it stands on | a table that the query reads |
| `jakarta.writes_table`, `spring.writes_table`, `jdbc.writes_table` | Access | the same | a table that the query changes |

The first row's kinds read a table (`Reads`), the second's change one (`Writes`).

The table is named in a text and nowhere in the code. `jdbc` is a plugin of its own, so that SQL over plain `java.sql`
is not told as of a framework that the code does not use. It declares no element.

| Plugin | Given the text | First argument, or value | Language |
|---|---|---|---|
| `jakarta` | `EntityManager` of `jakarta.persistence` or `javax.persistence` | `createQuery`, where it is given a text | JPQL |
| `jakarta` | the same | `createNativeQuery` | SQL |
| `spring` | `@Query` of `org.springframework.data.jpa.repository`, on a method | `value`, named or not; `nativeQuery` absent or `false` | JPQL |
| `spring` | the same | `nativeQuery = true` | SQL |
| `spring` | `JdbcTemplate`, `JdbcOperations`, `NamedParameterJdbcTemplate`, `NamedParameterJdbcOperations` | `query`, `queryForObject`, `queryForList`, `queryForMap`, `queryForRowSet`, `queryForStream`, `queryForInt`, `queryForLong`, `update`, `batchUpdate`, `execute` | SQL |
| `spring` | `JdbcClient` | `sql` | SQL |
| `jdbc` | `java.sql.Connection` | `prepareStatement`, `prepareCall` | SQL |
| `jdbc` | `java.sql.Statement` | `execute`, `executeQuery`, `executeUpdate`, `executeLargeUpdate`, `addBatch` | SQL |

- **Which calls:** those that the platform links to that member of that type from outside, every link of the name. An
  exact link allows exact rows, a likely one (a type that a wildcard import may bring, as `import java.sql.*`) makes them
  likely, and any other gives nothing. The platform looks a member up by the type that the code writes and knows no
  supertype of a type from outside, which is why each interface is listed for itself.
- **Which text:** what "What is asked for" reads. Of a batch that is given several texts only the first is read.
- **The evidence** is what is given the text: `createNativeQuery()`, `@Query`. The line is the call's or the annotation's.
  The reads and the writes of one declaration are each one row for a table and a certainty, with its places.
- **`getEntityManager()`** in a Java class that takes over `PanacheRepository` or `PanacheRepositoryBase` gives Jakarta's
  `EntityManager`, with `this.`, a receiver or nothing before it. A static import that may bring the name leaves it unread.
- **A name that no table has** is listed with the unresolved names of the declaration, under the kind of the query and as
  the query writes it. It is a name that stands where a table does, and no other word of the text.
- **A name that leads to no one table** (an entity without a table of its own, or more than 8 tables) makes no row; the
  revision counts it (`QUERY_NAMES_UNTOLD`) and says of which file. Past the bounds of the rows of a file it counts
  `STATEMENTS_CUT`.
- **Fan numbers:** a member counts no table, which a framework made. The declarations do change: the one around the method
  and the class of the table are then counterparts, though no code names one in the other ([model.md](model.md)).

**What is not told**, each without a word but where the lines above say otherwise:

- a constant of another file, a local that is assigned again, `String.format`, a builder or a Kotlin template; a text that
  the reader or the tokenizer refuses (below);
- a receiver whose type is not written and not followed: `conn.createStatement().executeQuery(..)`, `var st =
  conn.createStatement()`, `getJdbcTemplate()`, and in Kotlin `getEntityManager()` of a Panache repository;
- a call through a type of the repository that takes one of the types over (`interface Em extends EntityManager`, `class
  Dao extends JdbcTemplate`, also a bare `query(..)` inside it): the platform links it to that type and no further;
- `countQuery`, the `@NativeQuery` and the `@Query` of other modules of Spring Data, `@NamedQuery` and `createNamedQuery`;
- Hibernate's `Session` and `@SQLDelete`, jOOQ, Jdbi and MyBatis (Exposed's `exec` is told by `exposed`);
- a helper of the program that is handed a text and passes it on.

#### `framework/queries`: what they share

No plugin and no kind. It takes a text and which language it is, SQL or JPQL with HQL, and gives the names that the query
reads and those that it writes, each once, or refuses the text whole. **A text may hold a password:** of it only names
leave, a refusal says nothing about it, and nothing here logs or can be shown ([security.md](security.md)). It is no
parser of SQL: `text.blood` splits words from literals and comments, and `names.blood` knows one frame for each
parenthesis and the keywords that say where a table stands. It misses a name rather than takes a word for one, in one pass
over the text. `runs.blood` takes the calls of a file and makes the rows.

**The words and signs.** Comments, literals, parameters and the cast `::` are passed over. A name is a word, `"x"`,
`` `x` ``, or `[x]` of letters, digits, `_`, `$`, `-` and spaces. Any other `[` opens an array or a subscript, only
directly behind a word, `]` or `)`, and nothing up to its `]` counts.

**Where a name stands.** A parenthesis is a statement where its first word is `select`, `with`, `insert`, `update`,
`delete`, `merge`, `truncate` or JPQL's `from`, and only there do the keywords count (`extract(year from x)` names
nothing).

| Written | Read | Written to |
|---|---|---|
| `from a, b c`, `join`, `join fetch`, `straight_join` | every name of the list | |
| `from (a join b on …)` | `a` and `b` | |
| `insert into t (…)` | the names of its select, behind a `with` too | `t` |
| `update t … set`, `truncate t, u`, `merge into t` | what follows `from`, `join`, `using` | `t`, `u` |
| `delete from [only] t [[as] a]`, then `using`, `where`, `order by`, `limit`, `returning` or the end; JPQL may leave `from` out | what follows `using`, `join`, and in subqueries | `t` |

`update`, `delete`, `insert` and `merge` count only as the first word of a parenthesis or behind the queries of a `with`
(`for update` and `then update` give nothing). A written table is read only where it is named again. A target with no
alias of its own, whose name is an alias in the statement, is the table of the alias of its own list, as in SQL Server's
`update o … from orders o`, and where that list has none, the text is refused.

**What is no table:** a name before `(` (but after `insert into` and `merge into`); a name of a query of a `with`, where
it can be named (behind its body, inside it when `recursive` or after its `union`, never outside the parentheses of its
`with`); a dotted name that starts with an alias (`from orders o, o.items`); `dual`; a name with `@` behind it; and in
JPQL a path, whose last part starts with no capital (`join o.lines`), and a lone name in lower case after `join`.

**Each name** passes `aleph.framework.tables.name_of` part by part, at most three parts in SQL and 16 in JPQL, 256 bytes
together; beyond ASCII a part holds at most 24 letters and digits and nothing else. Any other, such as `"Order Lines"`,
is left out.

**Refused whole**, each because the text could be read otherwise or a rule for it would bring wrong rows of its own:

- **not one statement:** DDL, `set`, `call`, `exec`, `show`, `explain`, `begin … end`, `replace`, `upsert`, a second
  statement after `;`;
- **unclear for the database:** `//`, `/*!`, `/*+`, nested comments, a backslash but in `\:` and `\?` outside quotes,
  `'''…'''` that may end elsewhere, `$$`, `$tag$`, `q'…'`, `{`, `}`, `${`, any `#` but in Spring's `:#{…}` and `?#{…}`
  of `@Query` (so `#{#entityName}` too), `--x` or JPQL's `--` before a quote or `/*`, a carriage return alone in a
  comment, a `[` that is none of the above (`[% of x]`, `u.[Last, First]`), `]]` or a bracket in a literal or comment
  inside brackets, and anything that does not close;
- **`update`** of several tables (a comma or a join before `set`), with `ignore`, `low_priority`, `or …` or `top`, of a
  parenthesis, and `update statistics`;
- **`delete`** of any other form than in the table: `delete t`, `delete a from …`, `delete top`;
- **other rare forms:** a query of a `with` that an earlier one of the list names, `insert` without `into` or into a
  parenthesis, `for system_time from`, `for portion of`, a table before `partition`, `rows from`, `final table`,
  `nth_value … from last`, `merge top`, `truncate cluster`;
- **too much:** over 8,192 bytes, 4,096 words and signs, 32 parentheses deep or 32 names.

**Where it is wrong.** It misses what stands in brackets, also a subquery of an array; `merge` without `into`; `select …
into t`; a table behind `apply`, before a parenthesis (`from t (nolock)`) or listed by a comma behind a join whose
condition holds `case`; `table u`; an entity in lower case after `join`. It takes too much where a view, a table of the
system or a word that it does not know stands where a table does, which gives a name that no code maps.

**A piece of SQL** (`names_in_piece`, for the plain SQL of Kotlin code). Beside one statement it may be the queries of a
`with` (`a as (select …), b as (…)`), start with a join or `from`, or be a condition whose subqueries are read, and it may
close more or less than it opens. To be no sentence, a text that is not seen to be run needs `select`, `from`, `join`,
`into`, `update` or `with` in capitals, or a sign of SQL: `=`, `*`, `<`, `>`, a `?` that stands alone, a subquery,
`into t (`, `values (`, or a call before `from`; `update t` without `set` names
nothing. What the program puts in hides the letters beside it: `text_$x` is no name, `from $x join t` names `t`. Behind a
table it may be an `order by`, so what follows a comma then is no table (`from t $order, status`).

Nothing is certain of a piece, nor of a statement where what is put in may be a query of a `with`, which hides a table of
its name: in front of a statement, also in parentheses, in the list of a `with`, and between the table of an `insert` and
its `select` or `values`.

**From a name to a table** (`catalog.blood`). The catalog holds the elements of every kind that ends in `.table`,
whichever plugin made them, and for JPQL the mapped classes, each with its entity name, its own name and its primary
table. It is built once for a revision, so a SQL query finds the tables of Jakarta's classes and of Exposed's objects
alike. An entity is called by `@Entity(name = ..)`, else by the simple name of its class; where the annotation gives what
is not read, such as a constant, the name is not known.

| Name | Found | Told |
|---|---|---|
| SQL | one table of the very name, schema included where written | exact |
| SQL | several of the very name; else those equal without case, `_` and schema | possible each |
| JPQL | one class of that entity name, case counting, or of that name with packages, with a table | exact, to it |
| JPQL | several such classes | possible each, those with a table |
| JPQL | classes with no table of their own, or a class of that simple name whose entity name is not read | no row |
| either | more than 8 | none |
| either | nothing | unknown |

A SQL name that only another schema tells from a table's is possible too: which schema a name without one means is the
database's search path, which is not read, so two written schemas that differ are not told apart either.

### What an `EntityManager` is handed: `jakarta`, shipped, on `java` and `kotlin`

The same kinds as of queries written as text, `jakarta.reads_table` and `jakarta.writes_table`, from the declaration that
writes the call to the table of the entity. `framework/jakarta/manager.blood` holds the members,
`framework/repositories/managers.blood` makes the rows. The type is `EntityManager` of `jakarta.persistence` or
`javax.persistence`, and its calls are found as those of `createQuery` are.

| Member | First argument | Row |
|---|---|---|
| `find`, `getReference` | a class that is named there: `X.class`, `X::class.java` | reads the table of `X` |
| `refresh` | a value whose type is a mapped class | reads its table |
| `persist`, `merge`, `remove` | the same | writes its table |
| `lock`, `contains`, `detach` | | none: what `lock` runs depends on its mode, and the others run nothing |

- **The type of a value** is what the platform finds for the receiver of a call ("What is asked for"): a parameter, a
  local, a field, `new X()`, a call's result, a cast, `this`, a builder that Lombok makes. Where it is guessed the row is
  possible. Of `flag ? order : invoice`, with nothing of the repository above both, it is the first, possible.
- **An entity with no table of its own** is counted (`QUERY_NAMES_UNTOLD`). `Object`, a type parameter, a collection, an
  interface and a class that is not mapped give nothing.
- **A query and a call** of one declaration on one table are one row, with both names in its evidence.

**What is not told**, each without a word:

- a class that is not named where it is handed over (`find(type, id)`, `x.getClass()`, `T::class.java`, in Kotlin also one
  with its package or the class around it before it), `find` with an entity graph first;
- what `find` and `getReference` give: `em.remove(em.find(X.class, id))` reads the table, and that it writes it is missed;
- a method reference (`forEach(em::persist)`), a matcher of a mock (`eq(X.class)`), in Kotlin an argument that is passed by
  name or spread;
- Hibernate's `Session`, Spring's `TestEntityManager`, and a type of the program that takes `EntityManager` over.

**Where it may be wrong:** a row goes by the type that is written, so of an entity whose subclasses have tables of their
own (`TABLE_PER_CLASS`) `persist` may write one of those. In an anonymous or local class a name is taken for the local
outside it, though the class may inherit a field of that name, as for any receiver. A stub of a mock that names a class
(`when(em.find(X.class, 1L))`) is told as any call is.

### Repositories: `spring`, shipped, on `java` and `kotlin`

Which code reads and writes a table through a repository of Spring Data, where no query is written. The rows have the
kinds of the queries, `spring.reads_table` and `spring.writes_table`. `framework/repositories` holds the rules that
frameworks share, and `framework/spring/repositories.blood` the types and the lists of members.

**Which repository, for which table.** An interface of the program that extends `Repository`, `CrudRepository`,
`ListCrudRepository`, `PagingAndSortingRepository`, `ListPagingAndSortingRepository` or `JpaRepository`, written there
itself, with a class of the program as the first type argument. Its table is the primary table of that class. A class
that is not mapped gives nothing; a mapped one without a table of its own is counted (`QUERY_NAMES_UNTOLD`).

| Written | Row from | Reads | Writes |
|---|---|---|---|
| a call of an inherited member, `repo.save(x)` | the declaration that writes the call | `count`, `exists`, `existsById`, `findAll`, `findAllById`, `findBy`, `findById`, `findOne`, `getById`, `getOne`, `getReferenceById` | `save…`, `delete…`, `update` |
| a declared method without a body, whose name is a query | the method | `find`, `read`, `get`, `query`, `search`, `stream`, `count`, `exists`, then `…By…` | `delete`, `remove`, then `…By…` |
| a declared method with the name of an inherited member | the method | as that member | as that member |
| Kotlin's `repo.findByIdOrNull(id)`, an extension of Spring Data | the declaration that writes the call | reads | |

- **`findByIdOrNull`** is `org.springframework.data.repository.findByIdOrNull`, imported by its name, under another name
  too. What receives the call is typed for it ("What is asked for"), and the row is there where that is a repository:
  exact where the link, the type and the repository are sure. No row where the repository, or a type of the program above
  it, declares the name, since a member comes before an extension, nor where an extension of the program may be meant.
- **No statement counts twice:** a caller of a method that the repository declares gets no row, since its call leads to
  that method. A method with `@Query` gets the row of its query and none by its name.
- **Certainty:** exact, where the lead is certain, the entity is one class with one table, and everything above the
  repository is known. A type above it that the plugin does not know, or that is not found, may answer the call: the
  row is then possible.
- **The evidence** is `save()` for a call and the type taken over, `JpaRepository()`, for a declared method.

**What is not told**, each without a word:

- an interface of the program between the repository and Spring's, a type parameter as the entity, a call on
  `JpaSpecificationExecutor` alone, a type below a repository, such as a fake of a test;
- a declared method with an annotation of the program, which may carry a query itself, one that a type of the program
  above the repository declares too, and every declared method of a repository `X` where a class `XImpl` stands in any package, as
  Spring looks for it by that name;
- a call of `findAll()` where the repository declares only `findAll(Pageable)`: the name decides, not the parameters;
- a table that is reached by a property (`findByOwner_Name`), the tables of subclasses, and a named query that has the
  name of the method;
- Kotlin's `findByIdOrNull` with nothing written before it (`findByIdOrNull(1)` in the repository or in
  `with(repo) { .. }`), as a method reference (`repo::findByIdOrNull`), under an import of the whole package (the call is
  then left to the repository's members, which are not all known), or called from Java
  (`CrudRepositoryExtensionsKt.findByIdOrNull(repo, id)`);
- in Kotlin a method reference with nothing before it (`forEach(::delete)`);
- **in Kotlin** what the platform does not link ("What a type takes over from outside"): a name that an interface declares
  which shares a type below with the repository, and a call with no receiver where another may answer;
- the repositories of other modules of Spring Data, whose entities have no table.

### Repositories and entities of Panache: `quarkus`, shipped, on `java` and `kotlin`

Which code reads and writes a table through Panache. The rules of "Repositories: `spring`" hold, with these differences.
`framework/quarkus/panache.blood` holds the types and members, `fragments.blood` what a text is for.

| Dependency kind | Category | From | To |
|---|---|---|---|
| `quarkus.reads_table` | Access | the declaration that writes the call | the table that Panache reads |
| `quarkus.writes_table` | Access | the same | the table that Panache changes |

The first kind reads a table (`Reads`), the second changes one (`Writes`).

- **A repository** is a class, or an object of Kotlin, that takes over `PanacheRepository` or `PanacheRepositoryBase`, written there
  itself, with a class of the program as the first type argument. Its own methods are no queries by their names: the
  calls inside them give the rows, bare or after `this.`, as those from other classes do.
- **A companion** in Kotlin that takes over `PanacheCompanion` or `PanacheCompanionBase` is the repository of the entity
  that it names: `Hero.findById(1)`, `Hero.deleteAll()`. `Hero.persist(x)` is possible.
- **An entity** that takes over `PanacheEntity` or `PanacheEntityBase` is its own repository: `Hero.find(..)`,
  `hero.persist()`. `Hero.persist(x)` is possible, since it takes any object.
- **Which packages:** `io.quarkus.hibernate.orm.panache`, its `kotlin`, and `io.quarkus.hibernate.reactive.panache`. That of
  MongoDB has no table and gives nothing.

| Member | Reads | Writes |
|---|---|---|
| `findById`, `findByIdOptional`, `findByIds`, `findAll`, `listAll`, `streamAll` | the entity's table | |
| `persist`, `persistAndFlush`, `deleteById`, `deleteAll` | | the entity's table |
| `find`, `list`, `stream`, `count` | by the text | |
| `delete`, `update` | | by the text |

**A method reference** (`forEach(repo::save)`, `heroes::persist`) counts as a call, here and for Spring Data, from the
declaration that writes it. What is handed over is not known there, so of Panache `find`, `count` and the others that
take a text are possible, and so is `persist` on an entity.

**By the text**, the first argument, as Panache 3.40.1 itself builds the query:

| Text | Row |
|---|---|
| none, or only white space | the entity's table; nothing for `update` |
| starts with `from`, `select` or `with` in `find`, `list`, `stream`, `count`; with `delete` in `delete`; with `update` in `update` | a whole statement: what the query names ("Queries written as text"), and nothing of the entity |
| starts with `from` in `delete` | the same, behind the `delete` that Panache writes before it |
| starts with `from` in `update`, or with `#`, a named query | nothing |
| any other: `status = ?1`, `order by name`, `fromDate > ?1` | the entity's table |
| not read: a constant of another file, a text that the program puts together, an entity handed to `delete` | the entity's table, possible |

The first word counts only as a whole word with white space behind it, in any case. A table that a subquery inside a
fragment names is not told.

**What is not told**, each without a word:

- **in Kotlin** a call with no receiver of `persist` or `delete`, which the entity and its companion both have, inside
  either. With `this.` before it the row is there. Nor a call in the companion of a class that takes over Java's
  `PanacheEntity`, which has `find` and the others as statics;
- a class of the program between the repository and Panache, a type below a repository or an entity, an entity that is
  mapped to no table, also where the text is a whole statement on another;
- a name that the repository or the entity declares itself, `super.persist(x)` in it included, so a member that is
  overridden and calls the one above loses its table; in Kotlin a method reference with
  nothing before it, or on the name of an entity (`Hero::persist`).

**Where it may be wrong**, for Spring Data too: a row goes by the type that is written. A class below a repository that
overrides the member may answer instead (`CachedHeroes.findById`), and of an entity whose subclasses have tables of their
own (`TABLE_PER_CLASS`) `persist` may write one of those.

### `spring` and `microprofile`: reads of settings, shipped, on `java`, `kotlin` and `appsettings`

One dependency kind each, `spring.reads_setting` and `microprofile.reads_setting`, both Access. The source is the field,
parameter, method or class that carries the annotation, or the member that a value is bound to; the target is an
`appsettings.key`. The shared part is `framework/settings`.

An annotation is known by what its name resolves to, never by how it is written: `@Value` of Lombok is not Spring's.
Where the name may mean something else too, the read is no surer than possible.

| Written | Read |
|---|---|
| `@Value("${a.b}")`, in Kotlin `"\${a.b}"` | `a.b`; each placeholder of the text, also inside `#{..}` |
| `@Value("${a.b:default}")` | `a.b`. Nothing is read from the default, a placeholder in it neither |
| `@Value("${a.${b.c}}")` | `b.c`. A key that is put together is not followed |
| `@Value("\\${a.b}")`, a placeholder that never closes, `"a.b"` | nothing |
| `@ConditionalOnProperty(prefix = "a", name = "b")`, `value = {..}` | `a.b` for each name. A prefix that is a constant: nothing |
| `@ConfigurationProperties("a")` | the keys below `a`, each from the member that takes it |
| `@ConfigProperty(name = "a.b")` | `a.b` |
| `@ConfigProperty` with no name, on a field | what MicroProfile makes of it: `pkg.Outer.Inner.field`. A parameter, also a property of a Kotlin class's head, has no such name |
| `@ConfigMapping(prefix = "a")` | the keys below `a`, each from the method that takes it |

A key is looked up only where it is written as a key is (`appsettings.is_a_written_key`: letters of the usual scripts,
digits, `.`, `-`, `_`, brackets, and the rule against tokens that file names follow). A name that no file defines is
stored without what stands in brackets (`tokens[abc]` as `tokens`).

**Which key.** A name in code is held against the keys of the files the framework reads by itself
(`application`, `application-*`, and `bootstrap` for Spring; `microprofile-config` and `microprofile-config-*` for
MicroProfile). Which of them a program reads is decided when it starts, so **exact is told only where one place can be
meant**. Exact names the entry that the code names, not the value the program gets in the end: the environment, the
command line and a file outside the repository may set it over.

| Case | What is told |
|---|---|
| A key of a `.yml`, `.yaml` or `.properties` file that holds `spring.config.activate.on-profile`, `spring.config.activate.on-cloud-platform` or `spring.profiles` anywhere | Spring: candidate, as is every key of that file |
| Spring: a key of a set of tests, read from another set of a module that has several | Candidate |
| One key of the name in the product's settings of every module, in the reader's own module, under `src/main/resources` or `src/<name>Main/resources`, for a test also under its set of tests (also `config/` there for Spring, `META-INF/` for `microprofile-config`), written as the code writes it, in a file of no profile | Exact |
| The same name in several places: profile files, `.properties` and YAML, `%dev.`, twice in one file | Each is candidate |
| A key that stands only in a profile file, only as `%dev.x`, or only in `bootstrap` | Candidate |
| Spring: a file of the same name and folder below the resources may stand in front, so that the key's file is not read at all. For the product's code: its module has no `main` method and another module has such a file. For a test: the test resources of its module have one | Candidate |
| A key only of another module | Candidate. Where the own module has one, the others are not linked |
| A key of the module's test resources, read by the product's code | Candidate, beside the link to the product's key |
| A key of the module's test resources, read by a test | Counted like any other: exact where it is the only one |
| Keys of the test resources of another module | Not seen |
| A file that is not where the framework reads it, such as an Argo CD `application.yaml` or `src/dev/resources` | Candidate |
| Any settings file of the product read only in part (or of the module's tests, for a test) | Candidate: it may hold the name too |
| Another spelling (`a.maxSize` for `a.max-size`) | `@Value` and `@ConditionalOnProperty`: candidate. `@ConfigurationProperties`: as written so, and two spellings of one name are one read. MicroProfile: no match |
| No key of the name | Unresolved, with the name: not found |
| More than 8 keys, or more than 256 of one name in the whole repository | Unresolved: too many |

Aleph does not follow the build files' dependencies, so it cannot tell which module sits on which. Instead it takes a
module for an application where its main code (`src/main` or `src/<name>Main`) has a `main` that a program can start
with: `public static void main(String[])`, one without parameters that is not private, or Kotlin's at the top of a file.
That is a guess. A tool's `main` beside a library's code makes it pass for an application, so that a link is exact
where another module's file is read instead; an application that a server or a framework starts without one gets
candidates where exact would be right. Quarkus and SmallRye Config read every file of a name on the class path
(`PropertiesConfigSourceLoader.inClassPath`, SmallRye Config 3.10.2), so for MicroProfile none hides another.

**What a class binds.** `@ConfigurationProperties` and `@ConfigMapping` give one link for each key and member, not one
link from the class to everything below the prefix: the member is where the value is used. A link is as sure as the
key, and only a candidate where it is not sure that the member is given a value.

- Spring, **exact only for what a record or a Kotlin head is passed**. All of this has to hold:
  - the annotation stands on the type itself, and the type is a record with no written constructor but a compact one,
    or a Kotlin class whose only constructor is that of its head, with parameters;
  - the type is not private and not inner, and extends and implements nothing; the only other annotations on it are
    `@Validated`, `@EnableConfigurationProperties`, `@Deprecated`, `@SuppressWarnings`, `@FunctionalInterface`, and
    Kotlin's `@Deprecated`, `@Suppress` and `@OptIn`; and nothing in it is marked `@ConstructorBinding`, `@Autowired`
    or `@Inject`;
  - the key is the prefix plus the name of one component or head parameter, or `@Name`'s, with nothing below it, a list
    index neither; and the body of a Kotlin class has no other property of that name.
- Spring, **everything else that may be bound is possible**: whatever a setter sets, every key reached through a nested
  type, a map, a collection or an `Optional`, the parameters of any other constructor, what the body of a type declares,
  what Lombok writes (under the field's name and the setter's where they differ), what is only read and holds more, a
  Kotlin property of an unwritten type, a Kotlin `isX` under `is-x` and `x`. So a `@Component`, a class of setters and a
  Lombok class give no exact link.
- Spring, **left out** is only what the written code shows nothing to bind: what the constructor of a scanned component
  takes, a field whose written setter is private, protected or abstract, a Kotlin `private`, `internal` or
  `private set` property and a `val` of a written type that holds no more.
- SmallRye: methods that take nothing (sure is only an interface's own method without a body), in kebab case as SmallRye writes it (`isB2BEnabled` is `is-b2b-enabled`,
  `max_size` is `max-size`) unless `namingStrategy` or `@WithName` says otherwise; a nested interface with a mapping of
  its own is named as that says; a Kotlin property and a method with a body are candidates; `@WithParentName` takes the
  other names as candidates.
- A written type is followed to the class, record or interface of the same file that it resolves to, at most 8 deep. A
  type of another file, and one that may mean several, is not followed: its member takes every name below it, as
  candidates. A map is one by its type, of the JDK, Kotlin or Spring: its member takes every name below it as its keys.
  A key that matches no member goes to the type, as a candidate, only where the type takes over something or has
  members written for it that are not listed, and else nowhere. A key that no member takes is no error and is not listed as unresolved.
- `@ConfigurationProperties` on a method (`@Bean`): every key below the prefix, as candidates, from the method; with no
  prefix, nothing.

**Bounds**, for each framework and file: at most 5,000 rows and 200,000 steps, and 1,000 names below one prefix for
one binding, of at most 4,000 keys that the reader can see. Each key walked below a prefix is a step, also one that the
reader cannot see, and the walk ends where the steps do. Past one the framework stops, and the revision counts it
(`notes`, `SETTINGS_READS_CUT`). Neither the file nor the count is served by the API, so the user does not see it.

**Not followed**: `env.getProperty(..)`, `ConfigProvider`, Ktor's `environment.config.property(..)`, a constant in place
of a text, an annotation of the program that carries one of these, Spring's XML; `spring.config.name`,
`spring.config.location`, `spring.config.import` and the like, which say which files are read; values that a test or the
environment sets; and a class that carries `@ConfigurationProperties` and is never registered, or that a `@Bean`
method makes by hand, which is bound all the same here. So a setting that nothing is found to read has no count of who uses it rather than 0
([model.md](model.md)).

### `spring` and `jakarta`: injection, shipped, on `java` and `kotlin`

Which code is given an object by the container, and what provides it, as the kinds `spring.injects` and
`jakarta.injects` (Wiring). **A bean is no element**: the provider is the class or the method that makes it.

| | Spring | Jakarta, with Quarkus |
|---|---|---|
| Is given objects | `@Autowired` on a field, a constructor, a method or a parameter; the parameters of a `@Bean` method; the only constructor of a class of the next row, but for the last two of it, where none is marked | `@Inject` on a field, a constructor or a method; the parameters of a `@Produces` method; the only constructor of a class with a scope |
| Provides by its class | `@Component`, `@Service`, `@Repository`, `@Controller`, `@RestController`, `@ControllerAdvice`, `@RestControllerAdvice`, `@Configuration`, `@TestConfiguration`, `@SpringBootApplication`, `@SpringBootConfiguration`, `@AutoConfiguration`, `@ConfigurationProperties`, `@Named` | `@ApplicationScoped`, `@RequestScoped`, `@SessionScoped`, `@ConversationScoped`, `@Dependent`, `@Singleton`, `@Stateless`, `@Stateful`, EJB's `@Singleton`, `@Path` |
| Provides by a method | `@Bean` | `@Produces`, on a field too |
| Provides by an interface | one that takes over a `…Repository` of `org.springframework.data.` and has no `@NoRepositoryBean`; `@FeignClient` | `@ConfigMapping` (SmallRye), `@RegisterRestClient` |
| Told of the provider | `@Primary`, `@Profile`, `@Conditional`, `@ConditionalOn…` | `@Alternative`, `@DefaultBean`, `@IfBuildProfile` and the like |

- **The row's kind is that of the annotation that has the object given**, not of the provider: `@Inject` gives a
  `jakarta.injects`, also to a class of Spring's. Providers of both are looked up together.
- **The source** is the declaration in which the type is written: the field, the constructor or method, or the
  property in the head of a Kotlin class. So the pair is that of the code's own use of the type where the class itself
  is the provider, and fan-in counts it once.
- **The note** names annotations and nothing they are given: first the one that has the object given (for an unmarked
  constructor that of its class), then the provider's, as `@Autowired, @Service, @Profile`.
- **A class provides** only where an object of it can be made: not abstract, not inner, not inside a function. An
  interface or a class above it is provided too. A `@Bean` method provides the type it says it gives, not what it returns.
- A holder is looked into: `Optional`, `List`, `Set`, `Collection`, the values of a `Map`, an array, `ObjectProvider`,
  `ObjectFactory`, `Provider`, `Instance`. All that provide the type are linked, as for one object.
- What carries `@Value` or `@ConfigProperty` is a setting and no injection. A made constructor (Lombok) sets the final
  fields, where it takes as many values as there are. Beside a made one, a written one is not the only one.

| What is found | The row |
|---|---|
| The type is the repository's and one declaration provides it | **Exact**, but for the rows below. The program starts, so something was found, and only this one is known |
| Another class of the product is of the type, and nothing known provides it | Possible, where a class is what provides: the other may be provided in a way that is not followed |
| It is asked for by a name that the only provider does not have, or an annotation of the repository stands beside it | Possible: that may say another one |
| Several provide it | Each is possible. `@Qualifier` or `@Named` leaves those of that name, still possible; `@Primary` only stands in the note |
| Conditions or profiles on the provider | In the note; they do not lower it |
| The type is from outside, with a provider in the repository | Possible: a library may provide one as well |
| The type is generic (`Handler<Order>`) | Possible: what a provider's type is given is not compared |
| One of several constructors marked `@Autowired(required = false)` | Possible |
| An annotation that may be another, or a name that is not certain | Possible |
| Nothing provides a type of the repository | Unresolved, not found; nothing is said where the repository provides nothing at all |
| More than 8 provide it | Unresolved, too many |
| Nothing provides a type from outside | Nothing is said: a library provides it |

- **Spring gives a class not itself**, nor what its own `@Bean` methods make, where something else provides the type: a
  wrapper gets what it wraps (asked of 6.2.12, as the other rules above). Where the other is there under a condition,
  it is only possible. Jakarta has no such rule: both are possible.
- **What a test provides** is there for the tests of its own module, beside the product's.
- **Bounds** are those of the reads of settings; past one the revision counts it (`WIRING_CUT`).

**Not followed**: annotations of the program that carry one of these, `@Import`, XML, `FactoryBean`, `getBean`,
`@Resource`, `@Lookup`, records as components in a head without annotation, Kotlin's type aliases, a `@Bean` function whose type is neither
written nor told by its body (it is then no provider, so another may be exact beside it), Dagger's and Guice's modules, mocks
(`@MockitoBean`), classes that a tool writes (MapStruct's, so their interfaces are not found), qualifiers of the
program's own, whether a class is scanned at all, and which module sits on the class path of which.

### `spring` as planned: test data only, a framework on `java` and `kotlin`

A framework fact is an ordinary element or dependency of the framework's kinds, placed under the language element it was
derived from.

| Element kind | Category | Sits in |
|---|---|---|
| `spring.endpoint` (built, above), `.event_listener` | Callable | the handler |
| `spring.config_file` | File | a source set |
| `spring.config_property` | Value | a configuration file |

Its two kinds of settings are older than `appsettings`, which reads those files: a framework claims no file.

| Dependency kind | Category | Source | Target |
|---|---|---|---|
| `spring.publishes_to` | Wiring | what publishes an event | a listener that receives it |
| `spring.reads_property` | Access | what asks for the value | the configuration property |
| `spring.binds_property` | Access | a class bound to configuration | each property it is given |

## What fits badly

| Construct | Exact kind kept | Neutral view shows | Lost or approximate |
|---|---|---|---|
| Kotlin top-level function | `kotlin.function` in a file | A callable | Its JVM facade class is no element; a Java call through it leads to the function |
| Kotlin type alias | `kotlin.type_alias` | A type with an `aliases` type use | Member lookup follows up to eight aliases |
| Kotlin extension function | `kotlin.function` and `extension_of` | A callable that extends a type, not folded into it | Whether a member shadows it |
| Kotlin `expect` and `actual` | Modifier words | Two unrelated elements | The link between them |
| Kotlin destructuring declaration | a `kotlin.property` per name | Values | That one expression gives them all |
| Kotlin getter or setter | The grammar puts one written on the line of its property inside it and one further down beside it; the reader reads both as the property's | A property | |
| Kotlin operator calls (`a + b`, `a[i]`, `by`, `for`, destructuring) | none | Nothing | The function behind them is invisible in syntax |
| Kotlin members of implicit supertypes (`name` of an enum entry, `toString` called bare) | none | An unresolved name | The supertype is not written |
| Kotlin generic member inherited from a generic supertype | the written type | An unresolved receiver | Only the receiver's own type arguments are applied |
| Kotlin smart casts beyond `is` and `as` in one branch, and contracts | none | A candidate or an unresolved member, never `Container` where a type below declares the name; of a cast by a contract to an interface that shares no type with the written one, `Container` of the written one | Flow typing is the compiler's |
| Kotlin receiver of a function type that a library of the repository declares | the written type | Members of the receiver | A DSL from outside gives no receiver |
| Kotlin function passed to a function from outside | none | Members of the types around are candidates in it | Whether it has a receiver, and what that has |
| Kotlin overloads that only the second argument or a later one tells apart | `kotlin.function` | Candidates, or the holder | The types of further arguments are not compared |
| TypeScript value whose type no file writes, a list, a promise or a computed type | none | A call is an unresolved receiver; a read is told only directly after a name, `this` or `super`, or after a local of which something is shown | Nothing is inferred. It is much of what a file calls: tests and `map` |
| TypeScript field of an object type (`type A = { b: B }`) | none | Something inside the alias, as `Container` | The field; an object type writes no elements |
| TypeScript alias that takes its members from other types (`type G = Schemas["graph"]`) | none | Something inside the alias, as `Container` | Which member, whether there is one, and what it gives. An indexed access may give a list or a primitive, whose members are then said to be inside the alias too |
| TypeScript member of a value of a type from outside | none | A dependency on the type | Which member, and whether the type has it |
| TypeScript type guard (`isCircle(shape)`) | none | The member of the written type, as certain | A call does not show that it narrows |
| TypeScript global interface that the repository adds to (`declare global`) | none | A member outside | The declaration in the repository |
| TypeScript inherited member (`this.run()` of a base class) | none | An unresolved receiver | `extends` is not followed |
| TypeScript interface and constant of one name, imported once | both | Two candidates | It means both, one as a type and one as a value |
| TypeScript component behind `memo`, `forwardRef` or `lazy` | `typescript.variable` | A value that is rendered | That it is a function; its code belongs to the value |
| TypeScript object with functions (`const api = { load() {} }`) | `typescript.variable` | One value with all the code | Its functions as elements |
| TypeScript namespace, `declare module` | what they hold, in the file | The names without the namespace | The namespace, and that they add to another module. A name in a namespace that the file opens twice is looked up as of the file, so the dependency on a type may name the wrong one; such a type is not followed from a value |
| TypeScript declaration merging (an interface written twice) | one element each | Two types of one name | That they are one type |
| TypeScript imports through `tsconfig.json` paths or by the name of a workspace package | none | `NotFound` | Neither file is read for it |
| CommonJS (`require`, `module.exports`) | a call of a global | An external call | The dependency between the files |
| TypeScript generic argument, conditional and mapped types | `uses_type`, `aliases` | The types they name | What they compute |
| Java overloads where the type of an argument is not known | `java.method` | `Container`, the type that holds them, or candidates | Which one |
| Java value that comes out of a collection, a stream or another generic type from outside (`list.get(0).name()`, `x -> x.name()`) | none | An unresolved receiver | What the collection holds is not followed. It is most of what stays unresolved |
| Java class below a framework type | none | Types of its own package are candidates in it | The framework type may declare a type of that name |
| Java local taken into a class written in a method, where that class inherits a field of the same name | none | The local | Java means the field. No case in the projects tried |
| Java with Lombok | `java.class` | Accessors, builders, constructors and `log` as above; what is not followed ends at the type (`Container`) | What is generated is not declared |
| Rust method call on a generic bound | `rust.calls` | The trait's method, else a candidate | Which `impl` runs |
| Rust paths (`crate::`, `super::`), `use` trees and macro-made items | `rust.imports` | An import edge | A platform of its own: the JVM lookup order does not apply |
| Kotlin override without written visibility | none | Unknown visibility | What it replaces says |
| Kotlin extension function inside a class | `kotlin.function` and `extension_of` | A member of the class and of the receiver | A sum over types counts it twice |
| Code in accessors, initialisers, enum entries, class headers | the element's kind | Code in a value or a type | A measure over callables alone misses it |
| Constructors and `init` blocks | `kotlin.constructor`, `.initializer` | Callables with no incoming `Call`, which points at the type | They are not unused |
| Interface that extends an interface | `extends_interface` | Realization | Implementers counted by category include sub-interfaces |
| Enum entry, record component | their kinds | A value | Fields counted by category include them |
| Anonymous object, companion object, type alias | their kinds | A type | Types counted by category include them |
| Java sealed type | `java.permits` | TypeUse from the parent to the child | With the child's `implements` it looks like a cycle |
| Java package-private, `protected` | Visibility Namespace and Subtypes | The same | `protected` also reaches the package |
| Java annotation processors | `java.annotated_with` | An annotation edge | What the processor generates |
| Java module (`module-info`) | not modelled | Nothing | A deployment unit declared in a source file |
| Rust `impl` | `rust.impl` | An extension block beside the type | Readers expect the methods under the type |
| Rust `impl Trait for Type` | `rust.implements` | Realization from the block | The type is not its source |
| Rust `derive` | `rust.derives`, `rust.implements` | An annotation and a realization | The `impl` has no source text |
| Rust macro | `rust.macro`; calls as `invokes_macro` | A callable | Code inside invocations is raw tokens; needs its own unresolved reason |
| Rust lifetimes | none | Nothing | They carry no dependency between elements |
| Rust field mutability | none | Unknown | Mutability belongs to the binding |
| Rust `pub use` | `rust.reexports` | An import | It also creates a name |
| Rust `pub(in path)` | Modifier text (planned) | Namespace visibility | The exact reach |
| Settings file | `appsettings.file`, `.key` | A file and its values | Which profile, and which file overrides which, is only in its name |
| Settings key written twice | `appsettings.key` | Two values of one name | The later one wins when the program runs |
| Bean of Spring or Jakarta | none | The class or the method that makes it, and dependencies on it | It is a run-time object: one class may give several |
| Mapped class of Jakarta | `jakarta.table` | A value inside its class | The class is no element of its own; a table that no class maps has none, and two classes of one table give two |
| Relation between mapped classes | `jakarta.joins` | A dependency from the field to the other class's table | The inverse side, and which column joins the two |
| Single-table hierarchy | `jakarta.table` | One table for the class at the top | Which strategy a hierarchy has: a class below without a table name has none here, also where it has one of its own |
| Naming strategy of an ORM | `jakarta.table` | The name as written | What the database calls it |
| Conditional and library beans | `spring.injects`, `jakarta.injects` | A dependency with the condition in its note; nothing for a type from outside that only a library provides | Whether the condition holds, and what auto-configuration adds |
| Spring and Ktor calls by name or string (`getBean`, attributes, routes) | none | An unresolved or external call | The framework plugin adds the wiring; the platform knows no framework |

One thing fits badly in the store and not in the neutral view. `element_measures` has one row per element, and the
index job writes it as it reads each file. A language that makes one element of a type written in several files, such as
a C# partial class, would need that row added to by an upsert.

The same element would break fan-in and fan-out. Counterparts of declarations and members are told apart file by file,
since every row of a declaration comes with its file and no list of pairs is kept. A declaration written in two files
would count a counterpart once for each file that joins them, and so would the counterpart. No shipped language writes
one so: a Kotlin extension in another file is an element of its own.

## Settled, for whoever builds the Kotlin plugin

- An object used as a value (`val a = Registry`) is `kotlin.reads` with the object as its target.
- A primary constructor is an element when the class header has parentheses. It is the source of its parameters' types
  and of what their default values use. `kotlin.instantiates` still points at the type.
- A framework's dependencies are part of neutral counts and graphs, unlike its elements. An end that is a framework
  element counts for the language element that holds it.
- A framework's element may sit in an external one, for example to describe a bean that a library declares. It is then
  numbered with the elements from outside.

## Planned

None of this exists in code. Each part lands with its first production caller.

| Part | Form | Owner |
|---|---|---|
| Binding a plugin id to its functions | An `if` chain in `plugins/registry.blood` | Registry |

A platform's symbol table is a concrete type wrapped in an enum in the registry, so no `dyn` is needed and a second
platform adds a variant. Another JVM language adds its extractor and library data; the table and the lookup order get the
rules that are its own, as data where they can.

## Adding a language or framework

1. Write its kind table here first, with what fits badly. Do not force a construct into a category that says something
   else; say so in the table instead.
2. Create the package under `server/pkg/aleph/lang/` with `caps: []`, a `manifest()` and a test file that states the
   whole table. Languages that share modules and packages share a platform. Its extractor comes with a corpus in
   `testdata/corpus/` that has every element kind and every dependency kind of the table, and the streams the parser
   writes for it. A language with several grammars has a folder for each. It emits references and hands its `Library` data to the platform.
3. Set the role, `builds_on`, version 1, and for a language its file extensions, its file names where it claims by name,
   and its syntax contract.
4. Name the kinds by the rules under "Naming kinds": the same relation keeps the name it already has.
5. Add it to `server/pkg/aleph/plugins/registry.blood` and that package's dependencies. It is the only file that names
   concrete plugins: its manifest in `all()`, a variant of `Language` or `Platform`, and the arms of `Shipped` that the
   compiler then asks for. `Shipped` answers the `Toolbox` trait, which is all the worker knows of a plugin. A new
   parser is a tool `parse-<grammar>` in the runtime image.
6. When a language or framework that exists as test data is built, move its fixture into the package and delete the
   fixture.
7. Run `make backend-gate`.
