# Decisions

Newest first. Each entry says what was decided, why, and who decided: the **owner** of the project, or **Claude**, in
which case the owner may still change it. A reversed decision stays, marked as replaced.

| Date | Decision | Why | By |
|---|---|---|---|
| 2026-12-27 | Element ids are dense, and those of the repository are in pre-order, so that what is inside an element is one range of ids. External elements follow them. | Subtree filters need no index per level, and nested namespaces count as the contract says. Whoever fills the tables numbers them so. | Claude |
| 2026-12-27 | The lines of a dependency are an integer array on its row, not a table of their own. | Measured at 3.5 million dependencies: with a table the rows take 932 MB instead of 626 MB and 1.6 times as long to load. The table reads the first page of the heaviest pair of modules faster (7 ms against 100 ms), which does not matter at that size. A line is always one of the source's file. | Claude, at the coordinator's suggestion |
| 2026-12-27 | A roll-up row says how many of its places are in test code (`test_count`), by the source. | The graph's `test` filter chooses the dependencies counted, and a package holds test and other code. Without it the filter would sum millions of rows for one answer. A second count costs no row. | Claude |
| 2026-12-27 | Names are stored in byte order, and the search folds case in the database's own collation. | An upgrade of the C library changes no sort order. Byte order folds the case of ASCII letters only, which would miss `Łódź`. | Claude |
| 2026-12-27 | Sweeping a replaced revision deletes only its large rows (files now, elements and dependencies later). The revision, its counts and what made it stay. | They are small, and a trend over time is made of them. | Claude |
| 2026-12-27 | A job may run one hour in all, across its attempts, and may lose 100 files to failures. Beyond that it fails. | One worker serves every repository, so files that hang the parser must not block the others for a day. | Claude |
| 2026-12-27 | A repository over a limit fails as a whole. | A part of a repository would look like all of it. | Claude |
| 2026-12-27 | A stop of the worker uses up one of a job's four attempts. | The attempt number keeps two workers apart, so it only ever grows. | Claude |
| 2026-12-27 | The database itself allows one published and one unfinished revision per repository. | The rule then holds whatever a worker does. | Claude |
| 2026-12-27 | Files that no plugin reads are counted, not listed. | Most repositories hold many, and nothing more is known about them. | Claude |
| 2026-12-27 | A filter that takes several values repeats its name (`category=TYPE&category=CALLABLE`). Every other query parameter is still given once. | The graph and the lists filter by any of several categories and kinds, and the guidelines allow a repeated name where an operation documents it. | Claude |
| 2026-12-27 | The API counts dependencies separately for exact, container and candidate everywhere, and ranks and sorts by exact and container only. | One added number would let guesses pass for facts, and a candidate list of eight would rank an element up for one call. | Claude |
| 2026-12-27 | The places behind a dependency are asked for with the level the dependency was shown at. | An edge between two packages stands for what the level groups under them, which is not their subtrees: a package may hold other packages. | Claude |
| 2026-12-27 | A repository answers with its current revision and its latest job inline. | The list shows both for every row, without a request for each. | Claude |
| 2026-12-27 | An operation the spec declares and the server does not serve yet is left out of the contract run, which fails if a test exercised one. | The contract comes before the server, and a missing route answers 404, which a test could take for the operation's own. | Claude |
| 2026-12-27 | A create whose location is not a candidate with status `OK` is a 409 of type `repository-not-a-candidate`, checked after the name and before what is taken. The candidates say which are registered (`isRegistered`). | It is a conflict with what the last scan found, and the page has to tell it from a bad name. | Claude |
| 2026-12-27 | One rule for every name shown to people (repositories, users, folder locations): no control, bidirectional or invisible character, and something to see. The zero width joiner and non-joiner stay. | Such a name can be read as another. Scripts and emoji need the joiners. | Claude |
| 2026-12-27 | The scan itself records a folder refused for its name, as `UNSAFE_NAME`. The API only writes the name out. | The API cut the list before it refused these, so they came first and could push repositories off it. | Claude |
| 2026-12-27 | A linked `hooks` folder in a git directory is refused like any other link. | The library follows `ref: hooks/x`. | Claude |
| 2026-12-27 | Names are not normalized to NFC. | Blood's library has no normalization to call, and writing one is out of proportion now. | Claude |
| 2026-12-27 | A list takes no query parameter twice, and an id is written in digits only, without sign or leading zero. | The guidelines require the first, and one resource has one address. | Claude |
| 2026-12-27 | The graph page opens on packages, and people narrow or drill in from there. | Sixty elements are still readable; three hundred are not, whatever the layout. | Claude |
| 2026-12-27 | The graph uses three category hues and a grey, and every category has its own glyph. | Seven categories cannot be told apart by colour alone without the accent's purple or blue. | Claude |
| 2026-12-27 | A layout that overflows the stack is run again on the heaviest half of its edges. | dagre 3.1.5 overflows a worker from about 400 elements with 2,000 dependencies, and a graph may have 5,000. | Claude |
| 2026-12-27 | The gate for large graphs counts only the elements in scope. | The elements around the scope would gate every full default answer. | Claude |
| 2026-12-27 | The parser confines itself before it parses: a seccomp list of allowed calls, and anything else kills it. No Landlock. | It reads hostile text in C. The list leaves no call that opens a path or a connection, so Landlock would add nothing. | Claude |
| 2026-12-27 | The parser may use 512 MiB besides the files it holds. | About three times the worst honest 1 MiB file; one hostile file took 1.5 GiB. | Claude |
| 2026-12-27 | A parse batch never mixes repositories. | A parser that was taken over can read its whole batch and forge its answers. | Claude |
| 2026-12-27 | A syntax stream lists every symbol of the grammar, and a reader maps a node name to the set of its ids. | A grammar can use one name for several symbols (13 pairs in Kotlin). Taking the first would lose nodes silently. | Claude |
| 2026-12-27 | The parser always runs with the `C.UTF-8` locale. | Under another one the same file gives another tree. | Claude |
| 2026-12-27 | The parser's own time limit is soft, so the worker also bounds the time and memory of each batch. | One long step inside tree-sitter cannot be interrupted; the worst case took 3.9 s against a limit of 0.5 s. | Claude |
| 2026-12-27 | A repository is refused when a link lies anywhere the Git library would go through, inside the git directory too. | A link at `.git/objects` leads outside the folder as surely as a linked folder. | Claude |
| 2026-12-27 | Each scan replaces the whole list of found repositories in one transaction. | A reader sees one complete scan, and it does not depend on the clock. | Claude |
| 2026-12-27 | `ALEPH_REPOS_DIR` may itself be a repository, and a folder that does not exist stops `make up`. | One repository is a common case. A typing mistake would otherwise mount a new, empty folder. | Claude |
| 2026-12-27 | Removing a repository cancels its waiting job and asks a running one to stop. | The worker owns a running job and has to end it cleanly. | Claude |
| 2026-12-27 | Precision against compiled classes is counted without constants, inline calls and erased types. | Class files do not show them, so a correct tool would fail the first target (0.98 for packages). | Claude |
| 2026-12-27 | Name resolution gets simple type inference, and visibility decides before proximity. | Measured: at least 99.9% of the exact calls are right, and 3 to 5 points more class dependencies are found. | Claude |
| 2026-12-27 | Name search uses a trigram index, and dependencies between declarations are stored summed up. | At 2 million elements a rare name took 3 to 4 s to find and a hub 1.6 s, against a limit of 4 s for a request. | Claude |
| 2026-12-27 | The API answers only to local host names and those in `ALEPH_ALLOWED_HOSTS`. | Without it a web page could reach the API by DNS rebinding. | Claude |
| 2026-12-27 | Under `/api/`, cross-site requests are refused and a body must be JSON. | A foreign page could otherwise lock accounts out or keep the server busy. | Claude |
| 2026-12-27 | Refused requests are audited once a minute for each reason, with a count. | A flood must not fill the log. | Claude |
| 2026-12-27 | PostgreSQL listens on 127.0.0.1 inside the stack's namespace and publishes no port. | Every container on the default bridge could reach it, with a password from this repository. | Claude |
| 2026-12-27 | Containers drop every capability and cannot gain one. | Nothing Aleph runs needs one. | Claude |
| 2026-12-27 | A framework's dependencies count in neutral graphs, at the language element that holds their end. Its elements do not count. | A bean injected into another is real coupling; the bean itself is a class that is already counted. | Claude |
| 2026-12-27 | An element kind says whether it is external. Neutral counts take only non-external elements of languages and platforms. | External elements exist to end a dependency. Counting them, or a framework's beans as fields, would distort sizes and coupling. | Claude |
| 2026-12-27 | The module level is the nearest module that is not only a part of another, so a source set counts as its Gradle module. Test code is told apart by `is_test`. | Otherwise one module shows as several nodes with its dependencies split between them. | Claude |
| 2026-12-27 | A framework may build on several roots; a language or a platform has one. | One framework can serve unrelated language families. Modules, packages and name resolution cannot have two owners. | Claude |
| 2026-12-27 | Aleph first helps people comprehend and measure a codebase. Rules and conventions that it checks come much later. | The owner's order of goals. Rules also need trustworthy facts to check against. | Owner |
| 2026-12-27 | One relation has one kind name in every plugin, and an element kind takes the language's own word. A dependency word has one category everywhere, an element word among plugins that share a root. | Kind names are meant to be permanent once an index stores them. | Claude |
| 2026-12-27 | The design is checked against 50,000 files: about 2 million elements and 6 to 10 million stored dependencies. | That fits a large Spring service or a mid-size monorepo. A smaller target would need the same changes later. | Claude, confirmed by the owner |
| 2026-12-27 | Plugins are platforms, languages or frameworks. Seven element and nine dependency categories; JVM languages share a platform whose kinds are `jvm.*`. | A Java and Kotlin package must be one element. Renaming is cheap only before anything is stored. The owner saw this summary, not each kind name. | Claude, confirmed by the owner |
| 2026-12-27 | The worker reads one directory, `ALEPH_REPOS_DIR`, mounted read-only into the worker only. An administrator picks from the repositories it found. | The API never receives a path. | Claude, confirmed by the owner |
| 2026-12-27 | Precision is measured against compiled Toadie: the indexed commit, built from `git archive` in a throwaway JDK 21 container. | A hand-checked sample is far weaker. Nothing is uploaded. | Claude, confirmed by the owner |
| 2026-12-27 | Tree-sitter and the Kotlin grammar are fetched at image build by pinned commit, and each file used is checked by SHA-256. | Keeping them in the repository would add a 35 MB generated parser. | Claude, confirmed by the owner |
| 2026-12-27 | Kotlin scripts (`.kts`) are not indexed in milestone 2. | A script's top level holds statements, which the Kotlin kinds do not describe. | Claude |
| 2026-12-27 | Containment is the place of declaration and the only tree. Members added from outside are an `Extension` dependency. | A second parent would store members twice and make roll-ups ambiguous. | Claude |
| 2026-12-27 | A framework derives its facts from stored facts, never from syntax trees. | Otherwise every framework needs code for every language it supports. | Claude |
| 2026-12-27 | An element kind says whether it may sit at the top (`at_top`), and only a module kind may. | A module can sit at the top or inside another one, which a list of holders cannot say. | Claude |
| 2026-12-27 | The sign-in throttle never drops a count to make room. A full map refuses addresses it does not hold. | Dropping counts let a flood of made-up addresses switch the lockout off. | Claude |
| 2026-12-27 | A password over 1024 bytes is refused at sign-in without hashing or counting. | No account has one, and counting it let a caller fill the throttle quickly. | Claude |
| 2026-12-27 | Demotions and deletions lock the active administrator rows and check the caller again there. | Two administrators removing each other at the same moment must not leave none. | Claude |
| 2026-12-27 | Deleting an account raises its `auth_version`. | A deleted account restored in the database must not come back with live sessions. | Claude |
| 2026-12-27 | A new password is checked against the rules before the current one is checked. | A request that breaks the rules is 400 without reading the account or hashing. | Claude |
| 2026-12-27 | The HTTP server's own 413, 414, 431 and 400 stay plain text. | Blood cannot configure them. They carry nothing from the request. | Claude |
| 2026-12-27 | The language abstraction is checked against Kotlin, Java, Rust and Spring before the index schema is created. Java, Rust and Spring exist only as test data until they are built. | An abstraction tested with one language fits that language only, and changing it after the schema exists is expensive. | Claude |
| 2026-12-27 | A strong abstraction layer for object-oriented and similar languages comes before new features. | More languages and frameworks will follow: Java next, maybe Rust. | Owner |
| 2026-12-27 | Email addresses are printable ASCII only. | Look-alike and differently composed letters would give one mailbox two accounts. | Claude |
| 2026-12-27 | The public development password is refused everywhere. Only the development default for the first administrator uses it. | A password printed in the repository must not be chosen by anybody. | Claude |
| 2026-12-27 | A text that is not an email address is refused at sign-in without hashing or counting. | The rule is public, and no account can have such an address. | Claude |
| 2026-12-27 | Sign-in is throttled per address, not per caller, and a flood of sign-ins can still slow the whole API. | Only local clients reach it. A limit per caller would be needed before anything else does. | Claude |
| 2026-12-27 | A session idles out after an hour and ends after 12 hours. Its last use is written at most once a minute. | An hour is Toadie's idle window, and 12 hours covers a working day. Writing on every request would add a write to every read. | Claude |
| 2026-12-27 | Large Java projects with Spring and Quarkus come after Kotlin, and the design must already fit them. | Enterprise code is the later goal. A design for a few hundred files would have to be redone. | Owner |
| 2026-12-27 | Structure and co-change are two signals and are never merged into one score, for coupling and for cohesion. | The useful findings are where they disagree. | Claude |
| 2026-12-27 | Passwords use argon2id with 64 MiB, t=3, p=4. | One hash takes 111 to 145 ms, below the 400 ms limit we set. | Claude |
| 2026-12-27 | Production does not start while an account has the public development password. | Otherwise a demo database could go live with it. | Claude |
| 2026-12-27 | A separate Compose service holds the network and publishes the ports. | When PostgreSQL held it, restarting PostgreSQL cut the API off. | Claude |
| 2026-12-27 | The API ends a request after 4 seconds. | It serves one request at a time, so a frozen database froze everything. | Claude |
| 2026-12-26 | Knowledge maps are about coverage, never about the performance of people. | The aim is to find thin knowledge, not to rate anyone. | Claude |
| 2026-12-26 | Sign-in uses opaque sessions stored on the server, with no JWT and no refresh. | Least use of Blood's unaudited cryptography, and a session can be ended at once. | Claude |
| 2026-12-26 | Local accounts with roles. No single sign-on, MFA or password reset by email. | Enough for a tool that listens on 127.0.0.1. | Owner |
| 2026-12-26 | No line-coverage gate for Blood. Instead: a test file per source file, no dead code, and every declared API answer tested. | Blood has no coverage tool. | Claude |
| 2026-12-26 | Pull requests come from Git history first. The GitHub API is an optional source later. | History needs no access rights and covers merges. | Claude, at the owner's request |
| 2026-12-26 | A parser is a separate program that only emits a syntax tree. All meaning is decided in Blood. | Ready-made parsers are fine, but the core logic stays in Blood. A parser crash cannot take the worker down. | Owner |
| 2026-12-26 | Languages and frameworks are plugins with their own idiomatic kinds, mapped to shared categories. | Dependencies differ per language, and views must still work for all. | Owner |
| 2026-12-26 | The worker is a separate process. | A runtime trap in Blood ends the whole process. | Claude |
| 2026-12-26 | The back end is written in Blood and exists only in containers. | Blood is early alpha and not trusted on the development machine. | Owner |
