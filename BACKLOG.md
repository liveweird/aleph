# Current backlog

This is Aleph's single actionable backlog. It contains open work only; completed changes live in Git history, release
notes, tests, and the reference docs.

Each top-level item carries one status tag: `[next]`, `[todo]`, `[new]` (proposed, not yet confirmed), `[parked]` or
`[blocked]`. A proposed item enters as `[new]`; only the maintainer promotes it. A finished item is removed, not ticked.

## Query language

- [new] **Highlight what a query returns on the code map.**
- [new] **Have the API say which element of the answer holds each node, so that a package can frame its types.** The
  `parent` of a node is only its next coarser level, so the graph of a query frames no types with their package and no
  methods with their file.
- [new] **Leave out of "nothing calls it" what is called in another way.** On three projects 74 to 82% of the functions
  without a caller are constructors and initialisers, since creating a type is stored on the type. Of a sample of the
  rest, most are started by Ktor from `application.yaml`. A call of an overloaded function counts for the type around it.
- [new] **Save queries, and build one without typing.** Toadie has both.
- [new] **Find an element in the graph of a query and centre on it.** What depends on `EntityService` within 3 steps opens
  on the dependents, with `EntityService` itself off the screen, and the whole picture is too small to read.
- [new] **Count and sum in a query, and follow files that change together.** Left out of the first version.
- [new] **Accept `LIMIT`, `OPTIONAL MATCH` and edges without a direction in a query.** Each is refused with a message of
  its own.
- [new] **Show the lines of code behind an edge in the graph of a query.** The places are looked up by level, and the
  result of a query mixes levels.
- [new] **Draw the edges of a query's picture of modules on a large repository.** They are made from the sums by file,
  400,000 at most, and 300,000 generated elements already have 310,000. Where every node is a module the module sums
  would do, or the sums could be added up in the database first.
- [new] **Ask for endpoints in a query by what they lead to,** such as every endpoint that leads to one table.

## Languages and frameworks

- [new] **Keep `? extends` apart from the type it names.** `List<? extends Order>` is kept as `List<Order>`, so of
  `f(Class<Order>)` and `f(Object)` a `Class<? extends Order>` is said to go to the first, and `javac` takes the second.
- [new] **Follow Java's inference further.** What a method's own type parameter becomes (`run(order, x -> ..)`),
  `collect(..)`, a function written as a block, a contract that takes its one method over, and a value of a bounded type
  parameter (`<T extends Order> one.ship()`) are unknown receivers.
- [new] **List all types of the packages that Kotlin imports by itself.** A file that writes one which is not listed
  (`StringBuffer`, `@Target`) counts as one with unread code beside it, and loses its bare calls of inherited members.
- [new] **Link bare reads of inherited values in Kotlin** (`entityManager` in a class that takes it over).
- [new] **Link what a companion takes over from a type of the program** (`Hero.helper()`).
- [new] **Read the contracts of more functions** (`shouldBeInstanceOf<Port>()` of Kotest) as that of `assertIs` is.
- [new] **Follow a repository through an interface of the program** between it and Spring's (`BaseRepository<T>`), and
  tables that a method's name reaches by a property (`findByOwner_Name`).
- [new] **Follow what an `EntityManager` gives:** `em.remove(em.find(X.class, id))` tells the read and not the write, since
  nothing says what type `find`, `getReference` or `merge` give.
- [new] **Follow Hibernate's `Session` and Spring's `TestEntityManager`** as an `EntityManager` is, and `em::persist`.
- [new] **Mark a row as possible where a class below the entity has a table of its own** (`TABLE_PER_CLASS`), for
  repositories and `EntityManager` alike.
- [new] **Tell calls on a mock from real ones:** `when(em.find(X.class, 1L))` is told as a read by the test.
- [new] **Follow more forms of Kotlin's `findByIdOrNull`:** with nothing before it (`with(repo) { findByIdOrNull(1) }`),
  as a method reference (`repo::findByIdOrNull`), and under `import org.springframework.data.repository.*`.
- [new] **Tell which names of a type from outside are static,** so that a bare `persist(..)` or `delete(..)` in the
  companion of a Panache entity is told, as `find(..)` is.
- [new] **Follow more method references of Kotlin to a repository:** with nothing before it (`forEach(::delete)`), and on the
  name of an entity (`Hero::persist`).
- [new] **Read a query that is a constant of another file** (`@Query(Queries.FIND)`). Constants of the same file are read.
  Paths of endpoints follow constants to other files, with texts held in memory only, so a way exists. The owner left this
  for later on 2027-01-01. Of the ten test projects only Toadie has them, in Kotlin: there the constant has the link to
  the tables, and the function that runs it has none. The same goes for SQL that another function returns.
- [new] **Read a Kotlin template in a query** (`"select $COLUMNS from t"`), where it names constants only.
- [new] **Follow more ways to write a query:** `@SQLDelete` and `@SQLRestriction` of Hibernate,
  `@NamedQuery` with `createNamedQuery`, Hibernate's `Session`, `countQuery`, `@NativeQuery` and the `@Query` of the
  other modules of Spring Data.
- [new] **Follow a query through a helper of the program** that is handed a text and passes it on, and through a type of
  the program that takes one of the types over (`interface Em extends EntityManager`, `class Dao extends JdbcTemplate`).
- [new] **Follow a query on a statement or a manager whose type is not written:** `conn.createStatement().executeQuery(..)`,
  `getJdbcTemplate()`. The library data says nothing of what these return.
- [new] **Make an element for a table that queries name and no code maps,** with its readers and writers. It is an
  unresolved name on each method now, so it is not on the map.
- [new] **Count the texts of queries that are not read** and say of which files, so that a missing row can be told from
  code that uses no table.
- [new] **Follow more of what joins the tables of Exposed:** a table that is handed to a table class of the repository
  (`GoalLog : EventLogTable("goal_log", "goal_id", Goals)`), `foreignKey`, DAO classes and aliases.
- [new] **Follow more statements on the tables of Exposed:** a receiver that is not written (`with(Users) { .. }`, or a
  function of the table object), an alias and what is joined to it, a property that holds a table or a join, and the
  source of `mergeFrom`.
- [new] **Follow a table of Exposed that is handed to a helper** (`EventLog(database, GoalEvents)`, whose class then
  writes `table.insert { .. }`). It is why the endpoints page says that no endpoint leads to nine tables of Lettuce and three
  of Toadie, which endpoints do use.
- [new] **Follow a table of Exposed further:** through more than one table class of the repository, one that fixes the
  name or leaves it empty, a companion object that is a table, classes that are tables, the packages of Exposed
  before 1 (`org.jetbrains.exposed.sql`), and an id table that only `dao.id.*` imports, which the library data does
  not list.
- [new] **Lead a relation to a class that shares a table** (`@ManyToOne Dog`, where `Dog` is below a mapped `Animal` in one
  table) to the table of the one at the top. It is listed as not found, as is an `@Embeddable` key of a map.
- [new] **Follow `targetEntity` of a relation.** Its row is left out, since the written type may lead to another table.
- [new] **Follow more ways to provide an object:** annotations of the program that carry `@Service` or the like, qualifiers
  of its own, `FactoryBean`, `@Import`, Spring's XML, type aliases of Kotlin, and the modules of Dagger and Guice.
- [new] **Take a mapper of MapStruct as provided.** Its class is made when the program is built, so an injected mapper is
  said not to be found: most of the names not found in GeoPulse and Quarkus Super Heroes.
- [new] **Compare the type arguments of what is provided** (`Handler<Order>`), so that one of several can be told.
- [new] **Follow endpoints that are not written on a class of their own:** handlers of interfaces and abstract classes
  that a class takes over, and annotations of the program that carry a mapping.
- [new] **Follow more ways to write an endpoint's path with a constant:** a constant imported
  under another name. None of the test projects needs it.
- [new] **Put in front of an endpoint what goes before every path:** `server.servlet.context-path`, `@ApplicationPath`,
  `quarkus.rest.path`, `ktor.deployment.rootPath`. The first is a setting's value, which is never
  stored, so it needs the owner's word.
- [new] **Read the routes of Spring's `RouterFunction`, Quarkus' `@Route`, `@MessageMapping` and GraphQL.** The routes of
  Ktor are read. None of the owner's projects needs these.
- [new] **Show what Ktor serves without a handler of the program:** `staticFiles`, `singlePageApplication`, `swaggerUI`,
  `webSocket` and `sse`.
- [new] **Say what protects an endpoint of Ktor:** the names that `authenticate` and `rateLimit` around it are given.
- [new] **Do not take an imported extension for a member of an outside type.** `(row as? JsonObject)?.get("x")` in a file that
  imports Ktor's `get` is stored as a certain call of Ktor's, but a `JsonObject` is a map and has a `get` of its own.
- [new] **Tell `get` of Ktor's client from `get` of its server by the receiver.** A file that imports both by name, as tests and
  proxies do, has its routes counted and not made, though inside `routing { }` only the server's can be meant.
- [new] **Read a call `get() { }` that stands alone in Kotlin.** The parser takes it for the getter of a property, so the call
  is missing. `get { }` and `get("/x") { }` are read.
- [new] **Read the requests a program sends** (`@FeignClient`, `@RegisterRestClient`, Spring's `@HttpExchange`), and join
  them to the endpoints of another module that serve them.
- [new] **Follow calls on values that hold a function** in the ways from an endpoint. A handler that is kept outside the
  lines of its route and only named on them leads to no table.
- [new] **Tell an override whose parameter types are written differently** from those of the method above it. The ways
  from an endpoint do not go down to it.
- [new] **Say whose table a class below a mapped one has.** By reading `@Inheritance`: with one table for all
  it is that of the class at the top, and with the other two strategies each class has its own, named or not.
- [new] **Leave a class below one of two classes of one name without a table of its own.** The platform does not list a
  supertype that could be one of several, so nothing tells that one above may be mapped.
- [new] **Read `@SecondaryTables` in Kotlin,** where the tables inside are calls and no annotations.
- [new] **Follow a constant to a table's name** (`@Table(name = Names.ORDERS)`).
- [new] **Make the join and collection tables that are not named,** as the standard naming strategy names them.
- [new] **Read the mappings of Spring Data for JDBC and Mongo** (`@Table`, `@Document`) and Panache's `@MongoEntity`.
- [new] **Read mappings written in XML** (`orm.xml`).
- [new] **Read a YAML settings file past the `\$` of Gradle's `expand`.** It is an escape YAML does not have, so the
  reading stops there; Komga's two settings files give 35 of their 67 keys.
- [new] **Read `@project.version@` without quotes** in a YAML settings file, which Maven fills in. No value may start
  with `@`, so the reading stops there.
- [new] **Take no keys of a YAML file whose top level has both `apiVersion` and `kind`.** It is a Kubernetes manifest
  that has a settings file's name.
- [new] **Build every tree-sitter scanner with `TREE_SITTER_REUSE_ALLOCATOR`**, so that a failed allocation aborts.
- [new] **Name a key with dots under a Quarkus map as Quarkus does** (`category."io.example".level`), as a
  `.properties` file spells it. Aleph writes a YAML one without the quotes, as Spring does.
- [new] **Follow anchors, aliases and merge keys in YAML settings.** As they stand, one on its line is passed over and
  counted, and an anchor over a block stops the reading.
- [new] **Follow settings that code asks for while it runs**: `env.getProperty("x")`, `getRequiredProperty`,
  MicroProfile's `ConfigProvider.getConfig().getValue("x", ..)` and SmallRye's `getOptionalValue`.
- [new] **Follow Ktor's `environment.config.property("x")` and `propertyOrNull`**, and `config.config("x")` below it.
  The owner's own three projects read their settings so.
- [new] **Follow a constant to its text** where an annotation is given `@Value(Keys.URL)` or `prefix = PREFIX`.
- [new] **Read annotations of the program that carry one of Spring's or MicroProfile's** (a composed `@Value` or
  condition), and `@ConditionalOnBooleanProperty`, `@ConfigProperties`, `@PropertySource` and Spring's XML.
- [new] **Follow what a class binds into types of other files**, and the members it takes over. Today their names are
  candidates of the member or the type.
- [new] **Read the placeholders inside settings values** (`url: ${db.host}/x`), which would join setting to setting. The
  owner's line forbids storing values, not reading names out of them: ask first.
- [new] **Give Lombok's reader the annotation values of `FileFacts.annotations`.** It reads them from the tree itself.
- [new] **Follow the history of single settings keys.** Only the file's changes are kept.
- [new] **Keep no content id of a settings file.** `files.blob_oid` and `commit_changes` store Git's id of the whole
  file, so a guess of a password can be checked against the database. Leaving it out loses moved files in the history and
  needs a migration.
- [new] **Say "none found" of a source set that holds only settings.** It says "Used by: 0": a source set has no fan
  numbers, which is what says it of a package or module.
- [new] **Cut a placeholder at the separator that a program sets** instead of the colon. `${pwd-hunter2}` of such a
  program is stored as the name `pwd-hunter2`; the separator stands in a `PlaceholderConfigurer` or a property.
- [new] **Follow the dependencies of modules in the build files.** Which settings file hides which on the class path is
  now guessed from which module has a `main` method.
- [new] **Look through the API's answers for text of an annotation**: a contract test of the test stack that indexes a
  repository whose annotations hold a marker and reads its elements, dependencies and unresolved names. The worker's
  test looks through every table that these are read from, and no test runs the worker and the API together otherwise.
- [new] **Show that reads of settings were cut.** A framework that stops at a bound leaves a count in the revision
  (`notes`, `SETTINGS_READS_CUT`) that the API does not serve.
- [new] **Check the library data against the versions a repository declares.** It is read from one current version of each
  library, and for Ktor also from 2.x (`tools/library-data/pins.txt`). Another one can add a member equal to a name of the
  repository, which is then named as certain.
- [new] **Handle the code that MapStruct writes.** The classes it generates are not in the source, so a reference to one
  must read as generated, not as an error.
- [new] **Follow Lombok's members from Kotlin** where the build shows Lombok's plugin for the Kotlin compiler, or the
  class is in a module that is compiled first.
- [new] **Follow more of what Lombok writes:** `@SuperBuilder`, the methods of a `@Singular` field, a builder of a
  generic type or of a constructor or method, a customised builder class, `@Delegate`, `@Accessors`, static factories,
  `@With` on a record, and the values of `lombok.config` instead of only whether it is harmless.
- [new] **Say for each place, not for each row, that a link went through a member the build writes.** A row is one
  source, target, kind and certainty, so its note speaks of some of its places. Let a query ask for it.
- [new] **Show on the page of a type which members the build writes for it.**
- [new] **Know the type of a reference to a written method** (`Order::getName`): the link to the field is made, and what
  the reference gives where it is passed on is unknown.
- [new] **Test with a large open-source Spring and Quarkus project.** Limits that look fine on a few hundred files can
  fail on tens of thousands.
- [new] **Read methods that stand directly in a Java file.** A class that is not written has no element, so neither do
  they; their code counts for the file.
- [new] **Know more marks of generated Java code.** `Generated from .. by ANTLR` and the like are not known, and
  Hibernate's `@Generated`, which marks a column, is taken for one.
- [new] **Read more of a Maven build.** Properties, what a parent pom hands down, other source folders and those
  `build-helper` adds are not followed. What is seen and not followed is counted.
- [new] **Take a build of more than 1,000 poms.** They count among the 1,000 build files that are read, and one more
  fails the job.
- [new] **Know what the types of Spring and Quarkus have.** As for the JDK, their member names, and that they have no other
  member types than those listed: inside a class that extends one, a type of the own package or of a framework's import is
  a candidate today.
- [new] **Tell the types of more packages.** The `javax` packages of the Java EE before Jakarta, Hibernate's annotations,
  Jackson, OpenAPI, Spring Security and the packages under the listed ones, such as `org.mockito.stubbing`, are not read,
  so a name under two of their wildcard imports stays possible.
- [new] **Keep a language's own names certain under an import of a framework's package.** In Kotlin, `List` in a file
  with `import jakarta.persistence.*` is a candidate. The jars could say which of those names each package declares, as
  they do for Ktor (`quiet`).
- [new] **Know the classes nested in a type from outside, for Kotlin too.** Inside a Kotlin class that takes one over, such
  a class comes before a type of the package. Nothing lists them, so the type of the package is taken as certain, and a
  name of a framework is a candidate.
- [new] **Call it a write when Kotlin gives a `val` its first value.** `val a: Int; init { a = 1 }` is stored as a read of `a`. In
  Java it is a write.
- [new] **Read a value written with its whole package in Java.** `java.time.Month.MAY` without an import gives `java` as not found
  and an unknown receiver after it.
- [new] **Know that a Kotlin data class writes `toString`, `equals` and `hashCode`.** They are not among its generated members, so
  a call may be named exactly as that of a class above. Read from the code, not tried.
- [new] **Link an enum constant to the constructor it calls.** `RED(1)` in Java and in Kotlin gives no dependency on it.
- [new] **Follow a pattern variable wherever the language lets it live.** After `if (!(o instanceof T t) || ..) return;`, common
  in `equals`, its name is doubted.
- [new] **Doubt a local that a class in a method may hide.** Where that class inherits a field of the same name, Java means
  the field and Aleph names the local. No case in the projects tried.
- [new] **Give a generic method the type its arguments fix.** `<T> T pick(Class<T>)` gives an unknown.
- [new] **Apply the type arguments of an inherited member.** Only the receiver's own are applied.
- [new] **Choose between two declarations of one full name by the build.** Main and test, or two modules: the module graph
  could tell which one a file sees. Today both are candidates.
- [new] **Find the classes a build generates.** Protobuf, MapStruct and annotation processors write classes into a package; a
  name of theirs is not found.
- [new] **Let Java call a `suspend` function.** It takes one more argument there.
- [new] **Find the rest of what Java can reach of Kotlin.** Files that share a holder by `@JvmMultifileClass`, a setter marked
  `protected`, `@JvmStatic` on one accessor alone, and a file whose name begins with a letter beyond ASCII.
- [new] **Link a Kotlin class to the constructor of the class it extends.** `class K : Bean()` is only `kotlin.extends`, while Java's
  `super()`, when written, is a call.
- [new] **Read the references of Javadoc.** `{@link Type#member}` is a dependency a reader follows.
- [new] **Suggest a kind the repository has.** For the label `class` the query language now names `java.class`, the first
  in the alphabet, in a Kotlin repository too.
- [new] **Count the steps of the look for an import from a library that is not read.** It runs once for each implicit
  receiver around a name, and going through the file's wildcard imports spends no steps.
- [new] **Offer a candidate only from the modules a module depends on.** A name found by its name alone can be in a module
  that the caller's cannot see. The `project(":core")` lines of the build files say which it can.
- [new] **Know the members the compiler gives an enum.** `name`, `ordinal` and `compareTo` win over an extension of the
  same name, as `val Named.name` for an interface the enum implements. Aleph says the extension, as certain.
- [new] **Work out a value that comes out of deep blocks from the inside.** It is worked out cold: 9,078 steps at
  depth 30, and 8 candidates at depth 50. It is never wrong.
- [new] **Keep a call named `set` or `get` that follows a local `val`.** The grammar reads `set(x) { }` or `get() { }` on
  the line after one as an accessor, so the call is lost. None of Toadie, Flow and Lettuce writes it.
- [new] **Read an accessor after an initialiser without a `;`.** The grammar reads `var x = 0 private set` as an infix
  call. kotlinc refuses the line too, so only code that does not compile is affected.
- [new] **Follow what `this[0]` gives on a `List<T>` receiver.** A member of it stays unresolved, although the bound of
  `T` shows what it is.

### TypeScript and JavaScript

- [new] **Look names up through a namespace.** Blocks of one namespace share what they export, so a name in one may be
  what another declares, and Aleph looks it up as of the file. Such a dependency can name the wrong type as exact.
- [new] **Tell fewer reads that cannot be answered.** `typed.text.length` is told and stays unknown, since `text` has a
  written type that is not followed, a primitive or a list. The language does not see the type of a member that another
  file writes, so this needs the core to know it.
- [new] **Follow lists and promises.** `T[]`, `Array<T>`, `for..of`, an index, the functions passed to `map` and
  `filter`, `await` and `Promise<T>` give no type. `await` needs a term of its own in the core, the passed functions
  need rules for the library.
- [new] **Follow the types TypeScript computes.** A member of an alias of an indexed access, an intersection or a
  utility type such as `Pick` ends at the alias: which member it is, and what it gives, could be followed. Unions of two
  types, `Record`, `ReturnType`, `typeof`, tuples and function types say nothing.
- [new] **Follow primitives and bounds.** `string` is not looked up as `String`, and a member of a value of a type
  parameter is not looked up in its bound.
- [new] **Follow the types that are still left out.** A type declared in a body, a result that is not written, a `const`
  of a file without a written type, `let x = new X()`, the generics of libraries (`useState<Order>()`), a method that an
  object type writes and a pattern inside a pattern.
- [new] **Make the functions of an object elements.** `const api = { load() {} }` is one value today, with all the code of
  its functions. So is an object type: its fields are no elements.
- [new] **See through `memo`, `forwardRef` and `lazy`.** The component they wrap is a value, so its code is not among the
  functions.
- [new] **Find an inherited member.** `this.run()` of a base class is not found, although `extends` names the class.
- [new] **Read `tsconfig.json`** for `paths`, `baseUrl` and the globals it brings. An import such as `@/api` is not found
  without it. None of the three projects uses one.
- [new] **Follow an import of a package of the same repository.** It takes the workspaces and the `exports` of `package.json`.
- [new] **Read `require` and `module.exports`.** Older JavaScript has no other imports, so its files look unrelated.
- [new] **Read `namespace`, `declare module` and `declare global`.** What they hold is found, and the block is not.
- [new] **Say both when an import means both.** An interface and a constant of one name give two candidates today.
- [new] **Give style sheets, pictures and data files an element.** An import of one is dropped. It is the same question as
  configuration files for a framework.
- [new] **Leave copied libraries out.** A committed `node_modules` or bundle is read as source and only marked generated.
- [new] **Nest folders.** `src` and `src/pages` stand side by side in the graph and the map.
- [new] **Keep one list of what test code is.** The platforms and the pairs that change together each have their own.
- [new] **Say on the page that a revision was indexed before a language existed.** Its files look as if nothing can read them.

## Complexity

- [new] **Measure how long a function is and how many parameters it takes.** Neither is measured yet.
- [new] **Score framework constructs as their own elements.** A Ktor route handler is scored separately from the
  function that registers it. Without this, a function that only registers routes tops the list.
- [new] **Count recursion in rules version 2.** It needs resolved names in a score.
- [new] **Score stored revisions again when the rules version rises.** Only a new index job measures.
- [new] **Label test and generated code instead of excluding it.** Co-change between code and its tests is a useful
  signal; views filter on the label.
- [new] **Show the complexity a pull request adds or removes.** Compare against the base commit and place each function
  as a percentile within its own repository, not against a global threshold.

## Coupling

- [new] **Group files that change together,** beside the groups by coupling and never merged with them, as a second signal.
- [new] **Ask for groups by coupling in the query language:** the files of a group, or what crosses two groups.
- [new] **Show dependencies whose two ends change often but separately.** They are healthy boundaries, the other half of
  comparing dependencies with co-change (`model.md` section 4).
- [new] **Count co-change by pull request too,** beside the count by commit and never added to it.
- [new] **Mark pairs that change together on the graph,** where the code has no line between them.
- [new] **Try unrelated parts again for files, only where two parts are large.** Of 20 file findings read, asking the
  second largest part for 30 lines of declarations keeps all 4 that were worth a reader's time, 1 in doubt and 1 not,
  and leaves 16 of 53. The line was drawn on the findings it is judged by, so read the other 10 of the 16 first. It does
  not help types, where both good findings are small (`model.md` "Cohesion").
- [new] **Compare structural cohesion with co-change inside a container.** Keep them as two signals. The useful case is
  where they disagree: connected parts that never change together. For the parts of one file it needs the changes of each
  function (`model.md` "Split edits").
- [new] **Show how many of a container's dependencies stay inside it, relative to its size.** On Toadie the raw share
  mostly follows package size (rank correlation 0.71), and it is naturally low for shared helpers.
- [new] **Label facades and adapters.** Low cohesion is expected there and must not be reported as a problem.
- [new] **Report what a pull request does to the structure.** New dependencies across a boundary, and cycles that
  appear or grow.
- [new] **Find duplicated code whose copies changed separately.** Similar syntax trees with different later edits are a
  likely source of bugs.
- [new] **Show how many external systems each container talks to.** Framework plugins supply the evidence.

## History

- [new] **Draw what a change reached within a period.** The reach picture counts the whole history: only sums are stored,
  not which commit reached what, so it needs a migration and a new index.
- [new] **Let the marks on the graph and the results of a query follow the period of history.** Both read the whole
  history, and the page says so.
- [new] **Count the kinds of commits on the overview within a period.** They are sums made by the index job.
- [new] **Say how much more often two files change together than by chance, within a period.** It needs the number of
  commits counted, which is stored for the whole history only.
- [new] **Count a period on a large history.** It is counted when asked, refused after 2 seconds or above 300,000 file
  changes. On 200,000 generated elements it is refused, and most of the work follows the elements, not the file changes.
- [new] **Follow a function whose body changed while it was renamed or moved.** It is found again only by the same code,
  names aside. One that is merely similar starts its history again.
- [new] **Follow what one branch adds while another renames the file.** The two meet only in the merge, which is not read,
  so such a function is not measured.
- [new] **Give each passed function a history of its own.** A function that registers routes changes with every handler
  passed to it, and stands among the hotspots for it.
- [new] **Say on the page why there are no numbers of changes when there were too many.** The revision records it
  (`history.pieces`), and the page only asks to index again.
- [new] **Point out commits that touch many modules.** They show where one change needs several parts of the system.
  Mechanical changes have to be left out (`model.md` section 3).
- [new] **Show where parallel work meets.** Files changed on both sides of a merge, from the history of `HEAD` alone.
  What is open right now, files that several unmerged branches change, would need other branches, which are not read.
- [new] **Find patch magnets.** Places that get small repairs again and again, which a list of hotspots can miss. It
  needs the changed lines of each commit; the content ids to compare are stored.
- [new] **Count a subclass as reached by the constructor of its base class.** `class A : B(1)` is stored as an extension
  only, so a changed constructor of `B` does not reach `A`.
- [new] **Count who copies a data class as reached by its constructor.** The stored call names only the type, so `copy`
  looks like any member from outside (`model.md` section 3).
- [new] **Point out code that gets more complex with each fix.** It needs the complexity of a function at earlier commits,
  which would have to be scored as the versions are read.
- [new] **Measure the history of a large repository.** The limits of 200,000 commits and 5 million changes are chosen, not
  tried; the largest one read has 1,435 commits.

## Knowledge maps

- [todo] **Show who knows which part of the code.** Estimate knowledge per person for each function from the changes they
  made, with recent work counting more, then roll it up through files and packages. Every estimate links to the commits
  behind it. What counts is agreed (`decisions.md`, 2027-01-02). Draft pictures are judged before the map is built.
- [todo] **Show knowledge risk.** For each area: how many people know it well, areas only one person knows, areas whose
  experts are no longer active, and what would be left uncovered if a chosen person were away.
- [new] **Show gaps for a person or team.** List the areas they depend on or work next to but have not changed, and who
  could teach them.
- [todo] **Merge identities and classify contributors.** One person often has several names and emails. Support
  `.mailmap` and manual merges, and treat bots separately. This comes first: the maps are wrong without it.
- [new] **Treat AI co-authored commits as weaker evidence of human knowledge.** Read `Co-Authored-By` trailers, make the
  weight configurable, and show areas written mostly with AI as their own risk. The owner decided on 2027-01-02 that the
  human counts in full and the share with AI is shown beside it, so a lower weight needs a measurement that justifies it.
- [new] **Discount commits that carry no knowledge.** Mass renames, formatting, dependency updates and generated code
  must not make someone an expert.
- [new] **Count pull request reviews as knowledge.** Reviewing code is evidence of knowing it. This needs the optional
  GitHub source.
- [new] **Keep knowledge maps about coverage, not performance.** No leaderboards, commit counts per person or
  productivity scores. Every signed-in user sees names; only an admin may ask what is uncovered without a person.
- [todo] **Choose a public Kotlin repository with many contributors as test data.** A repository with one author cannot
  exercise these features. Found: dgs-framework (Kotlin, 130 people), with komga, apollo and conductor beside it.

## Deeper analysis

- [new] **Resolve members of implicit supertypes**, such as an enum entry's `name`. They are `NotFound` today.
- [new] **Keep the type argument of a generic supertype.** In `class A : Base<Product>`, an inherited member loses it.
- [new] **Offer imported extensions from libraries as candidates** when the receiver's type is unknown.
- [new] **Give an indexed assignment a reference.** `it[column] = x` in Exposed calls an operator `set` and gives no
  reference, so about 80 calls on Flow are not found.
- [new] **Decide whether to analyse data flow inside functions.** Variable lifetimes, captured mutable state and mixed
  side effects need more than syntax. The proposal is to park this until the query language and rules ship.

## Operation

- [new] **Pin the Blood compiler by its hash.** The installer checks the archive against a list from the same release, so a
  release that is replaced upstream would install another compiler unnoticed. The packages are pinned. In the same step:
  let a gate check the installer's hash that `blood.md` names, and run the gates with `--locked`.
- [new] **Test what the HTTP server refuses by itself** (400, 413, 414, 431), so that an upgrade cannot change it unnoticed.
- [new] **Say in `security.md` how the database connection is protected.** Without `sslmode` in `DATABASE_URL` it falls back
  to plain text, which matters only for a database on another machine.
- [new] **Decide whether to take cryptography from AWS-LC** (`crypto.awslc`, `tls.awslc`, since Blood 0.0.28) in place of
  Blood's own, which is unaudited. It also computes Argon2. It is native code in both programs, downloaded when they are
  built, and its Blood binding is unaudited too.
- [new] **Let the test of reads without statistics give queries and pictures more time on a slow machine.** They run
  under the API's fixed limits (600 ms for a picture's edges), so a machine several times slower may still fail there.
- [new] **Keep the tests that hash passwords or read many rows from failing on a busy machine.** Two tests tagged `db` (the
  password change and the reads without statistics) ran into their time limits while other gates ran beside them.
- [new] **Test the parser on arm64 in CI.** The C library makes other calls there, and Ubuntu 26.04 broke the parser on arm64 only.
  CI runs on x86-64, so just the image build on a developer's machine sees it.
- [new] **Bound the work on one file in the worker.** A job checks the clock and listens for a stop between files only
  (`Duty.keep`). One generated 1 MiB file (eight imports of 32 long parts, all `as a`, and 492,000 reads of `a`) took
  109 s, past the 60 s lease; other shapes may be slower. Check the clock inside the loops over a file's references,
  or cap the references of a file.
- [new] **Give the worker and the database no way out.** Neither needs the network. If Blood's PostgreSQL driver speaks
  over a Unix socket, both can run with `network_mode: none`.
- [new] **Limit the memory of the API.** Only the worker has a limit.
- [new] **Record who uses up their query time.** An audit event with the user's id and nothing of the query, at most
  once per user in a while.
- [new] **Limit the walk up the scopes of an element from outside.** It recurses once for each level, and how deep the
  names of a library nest is chosen by the repository that imports them.
- [new] **Test the analysis with files built to be slow or deep.** A file whose resolution is slow, with its time
  pinned, and one with 2,000 nested parentheses.
- [new] **Measure a whole job at the design size, and hold less in the second pass.** Calculated, not measured, 50,000
  files need about 3.5 GB against the worker's 3 GB (`indexing.md`). The names, qualified names, keys and details of the
  elements are needed again only when their rows are written, after the second pass, which also gives them their counts.
  Holding less means writing the elements first and their counts later, or keeping the text in scratch files.
- [new] **Say what a revision's notes and faults were.** A revision keeps their number by coarse reason, the API serves
  neither, and the lines are dropped. A rule of its own on each finding would let a view say which check of which kind
  failed.
- [new] **Check what the indexes of `elements` earn.** On three real projects they take 61 MB of the table's 85, more than
  twice its rows. Look once the API serves the lists and the graph, and drop what no query uses.
- [new] **Limit sign-in attempts per caller.** About seven attempts a second keep the API busy, because it answers one
  request at a time and each attempt costs a password hash. Needed before Aleph is reachable from other machines.

- [new] **Create the first administrator with a generated password.** `make up` uses a public development password until
  somebody changes it. Any local program can sign in with it until then.
- [new] **Slow down guesses at the current password.** Someone with a stolen session can guess it without a lockout.
- [new] **Keep sign-in lockouts across a restart.** They live in memory, so a restart forgets them.
- [new] **Count repeated sign-in failures in the audit log.** Failures without a lockout (a malformed address, an unknown
  token) write one line each, so a flood of them can push older events out.
- [new] **Watch tree-sitter and its grammars for new versions.** They are pinned by commit, and neither Dependabot nor
  the image scan sees them.
- [new] **Give the worker a database role of its own.** It shares the API's account, which owns the database. It needs only
  the tables of the index.
- [new] **Close the last race when reading a repository.** Someone who may write to a repository's folder can swap parts of
  it for links during a job and put them back, and so record the file names of a neighbouring one. It matters once
  people who must not see each other's repositories share the folder.
- [new] **Give each top-level folder its own share of the scan.** One folder with thousands of subfolders can use up the
  limit, and repositories after it are not found. Administrators should see that a scan was cut short.
- [new] **Treat differently composed names as equal.** `é` can be one character or two, so two names can look the same.
  Blood has no Unicode normalization yet.
- [new] **Audit dependencies and scan for secrets in CI.** Only the operating system packages of the image are scanned.
- [new] **Ask every operation of the contract without signing in.** One test that reads the spec and expects `401` from each
  operation not marked public. Today each has a test of its own.
- [new] **Send unknown requests at the public endpoints in CI.** A Blood trap ends the whole API, so the test looks for
  input that causes one.
- [new] **Limit the heavy reads of one signed-in user.** The API answers one request at a time, so a loop over the
  largest graph or the places between two modules keeps it from everyone else, and a statement that ran past the 4
  seconds of its request runs on in the database for up to 5.
- [new] **Limit the temporary files and memory of the database.** Neither has a limit in the Compose stack, and PostgreSQL
  writes the whole text of a statement it cancels to its log, up to half a megabyte for the largest query.
- [new] **Keep the element reads quick in a revision without statistics.** At 400,000 elements one element then takes
  0.3 to 0.7 s, most of it in the walk up to its ancestors, and a search by name 143 ms, against a few ms analyzed:
  `elements/repository.blood` still rests on the statistics.

## Web app

- [new] **Keep the labels of the kinds in one place for all kinds** of the web app, so that a new plugin's kind is named
  once.
- [new] **Show who uses a library.** Pick `java.sql` or Exposed and see which packages and files touch it, and which of
  them should not. A query answers it already: on Toadie only test code uses `java.sql`, and 19 packages use Exposed.
  Packages of one library should be grouped under it: Toadie has 171 external packages and groups of packages.
- [new] **Follow the callers of a repository method to its table.** With Spring Data and Panache a use starts at the
  method of the repository, so the tables page shows the repository's package and not the code that calls it.
- [new] **Link a collection table to the table of its owner** (`@CollectionTable`). The tables page lists it without a
  relation.
- [new] **Show the tables of one module or package.** The tables page has the whole repository.
- [new] **Show the endpoints of one module or package.** The endpoints page has the whole repository.
- [new] **Show on the page of a function which endpoints lead to it.** Only a table says which endpoints do.
- [new] **Say something of endpoints on the overview,** such as how many there are and how many GET ones can write.
- [new] **Compare what an endpoint leads to between two revisions.**
- [new] **Count other safe methods than GET in "can write".** `HEAD` and `OPTIONS` are not meant to change anything either.
- [new] **Read the tables that only a migration creates,** and the keys between tables that only a migration declares.
- [todo] **Make a dense graph readable.** From about 300 elements or 1,500 dependencies the picture is faint lines. Try
  summing up by package, hiding weak dependencies, or another layout. The owner approved drafts on 2027-01-02: packages
  summed up in layers, and a matrix above about 40 boxes (`decisions.md`).
- [new] **Let the element list be asked for everything under an element.** `parentId` reaches only direct children, and
  packages lie under a module's source sets, so the graph's package choice offers the whole repository's packages inside
  a module. With the filter it can offer the module's own.
- [new] **Report dagre's stack overflow upstream.** A fixed version would make the thinning of edges unnecessary. Toadie
  uses the same version, so it is probably affected too.
- [new] **List the licences of the npm packages in the image.** `THIRD-PARTY-NOTICES.md` covers only the parser.
- [new] **Say which language is selected in the account menu.** A check mark shows it, but a screen reader does not hear
  it. The theme entries already do this.
- [new] **Cover more browser journeys.** Missing: the lockout message, an expired session, sorting and paging, the theme
  switcher, narrow screens, keyboard only, Firefox and WebKit.
- [new] **Follow a renamed function from a kept address to its new one.** The page of an element says it is gone,
  although the history may know what it became (`element_pieces`).
- [new] **Link a module or a package to its folder in the source control.** Only files, and what is written in them, have
  a link; a folder is reached through its files.
- [new] **Say when the indexed commit is in no remote-tracking ref.** A commit that was not pushed is linked like any
  other, and the host answers that it has no such page.
- [new] **Let an administrator write the link templates of another host.** Only the four known families have links, so a
  host that lays its pages out differently has none.
- [new] **Recognise the SSH host aliases of well-known hosts.** A remote through `ssh.github.com`, `altssh.gitlab.com` or
  `altssh.bitbucket.org`, which hosts offer for SSH on port 443, is proposed as a web address at that name. It is not the
  host of the web pages, and no family is known for it, so it gets no links.
- [new] **Record when the detected address of a repository changes.** It becomes the target of every link after the next
  index, and nothing says that it did.
- [new] **Show the detected address to administrators only while links are switched off.** Every signed-in user sees it
  today, also when an administrator chose no links.
- [new] **One switch for test code, the same on every page.** The graph, the query, the element list and the code map each
  keep a choice of their own, as libraries did, and none is in an address.
- [new] **Show libraries for a query that asks for them.** `WHERE x.external = true` with libraries off shows nothing until
  the switch is pressed. The picture already starts with candidates where the query names them.
- [new] **Say how many libraries a graph leaves out.** The lists count them; `getGraph` answers no count.

## Rules (after comprehension and measurement)

- [parked] **Let users define rules and conventions, and check whether the code meets them.** For example, which
  packages may depend on which, by dependency kind. A violation points at the lines that break the rule.
- [parked] **Ship ready-made rules next to user-defined ones.** Candidates: direct use of clocks, globals or the network
  in business logic. Do not repeat what detekt already checks, such as swallowed exceptions.
