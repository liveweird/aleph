# library-data

Writes what three plugins are told of code outside a repository, between the marker lines of a file of each. The rest of
each file is written by hand.

| Written | Read from |
|---|---|
| `server/pkg/aleph/lang/kotlin/libraries.blood` | The jars of the libraries a Kotlin repository commonly uses |
| `server/pkg/aleph/lang/jvm/frameworks.blood` | The jars of the frameworks a Java or Kotlin repository commonly uses |
| `server/pkg/aleph/lang/java/jdk.blood` | The JDK of the container image |

What the data is for and where it stops:
[plugins.md](../../.claude/docs/plugins.md#what-a-language-tells-of-common-libraries).

```sh
make library-data
```

It needs Docker and make, as everything here does. No gate runs it: the committed file is what the gates test.

| File | What it holds |
|---|---|
| `pins.txt` | The container image, and every jar with its version and checksum |
| `Generate.java` | Which receivers and packages are listed, of the libraries, the frameworks and the JDK, and how the Blood text is written |

Two containers run, one after the other. The first downloads the jars that `build/library-data/` does not have yet from
Maven Central and refuses one whose checksum is not the pinned one; it is the only one with a network. It goes through
all the pins before it fails, and says of each refused jar what Maven Central answered or which checksum it served, so a
new pin is written with any checksum and corrected from the run. The second has none, checks the checksums again before
it reads a jar, and reads the JDK it runs on. Neither creates a Docker network.

A line that begins with `older` is an earlier major version whose packages have the same names. It adds to the quiet
packages' exceptions, to the answers and to the functions, so that nothing is said that holds for the newer version
only. The types of `declares` come from the current version alone.

What it reads:

- **Quiet packages.** The packages of Ktor, Exposed and the kotlinx libraries, and which of the names that need no
  import each declares anyway. Those names are read from `defaults.blood`, so run it again after changing them.
- **Answers.** For each receiver, the members of its class and supertypes and the extension functions for them.
- **Declared types.** The classes of the packages that a file commonly imports whole.
- **Declared functions.** Of the names in `ASKED` alone, the ones that a framework reads code by: for every package,
  which of them it declares at its top, public, and for each receiver of `RECEIVERS` which are its members. Read from
  the `kotlin.Metadata` of the class files, not from their method names, which are those for Java. A name that a
  framework starts to follow is added to `ASKED`; a test fails where one is missing. A package that both versions
  have declares a name for sure only where both do.

## What it reads of the frameworks

The `types` lines of `pins.txt` are jars of Jakarta, Spring, MicroProfile, Quarkus, Lombok, JUnit, Mockito and AssertJ.
Of the packages that `FRAMEWORK_PACKAGES` in `Generate.java` lists, not of those under them, it writes the types that
can be named from outside: public ones, and public static member types of those, under the name of their type. The class
files are read by the generator itself, so no library that a jar builds on is needed. A member type that is of a value
of its type, not static, is left out, as a static import does not bring it.

Of the types of the Panache packages that code takes over (`ANSWERING_PACKAGES` and `ANSWERING_TYPES`) it also writes
every name they answer to (`framework_answers`): the methods, fields and member types of the type and of every type above
it, public or protected, the static ones included, without the methods a compiler writes, and for Kotlin alone the
property names of getters (setters give none). Which names are no method, and which methods take nothing or a vararg
alone, are written apart. The names are the union over the versions read. A name too few would tell a wrong link, and so
can a name too many: a listed method comes before a wildcard import, a static import and an extension of the program, so a
project on a version that lacks it may be told of a link into the type. A type whose supertypes are not all in the jars,
or that has a companion above it, gets no row, and the generator says so (`no answers for ..`).

The jars of one version are one version of their packages. A name that every version with the package (or the type) has
is told as `types`; one that only some have, as `perhaps`. So a new version is added as further lines, never by changing
an older one:

- Beside the current release an old one, so that nothing is told as sure that only a later one has: mostly the first of
  the oldest major that keeps the package names (Spring 5.0, Spring Boot 2.0), and of Spring also a late one of the major
  before the current (6.2, Boot 3.5). The first releases of the majors between are not read (Spring 6.0, Spring Boot 3.0
  and 4.0, Mockito 3 and 4, AssertJ 3.0, Quarkus 3.0, MicroProfile Config 3.0): what only those lacked is told as sure.
- Of Lombok, the first release of the 1.18 line, which added annotations within it.
- Of a package that the first release lacks, the first release that has it, as `junit-jupiter-api` 5.1.0 and 5.4.0 for
  `org.junit.jupiter.api.condition` and `.io`: else only the current version would speak for it.
- Where a later major removed types, also the last release that had them, so that they are told as `perhaps`.
- Every version of an artifact is pinned with the same versions of the artifacts that share its packages, such as
  `spring-boot-webmvc-test` or `io.quarkus.arc:arc` beside `quarkus-arc`. A package that two artifacts hold under two
  version numbers has no sure name.

## What it reads of the JDK

The public types, member types with them, of `java.lang`, `java.util`, `java.util.function`, `java.util.concurrent`,
`java.util.stream`, `java.io`, `java.nio.file`, `java.time`, `java.math` and `java.net`: the packages whose types
signatures commonly name. The packages under them (`java.util.concurrent.atomic`, `java.time.format`, ...) are not
read, and nothing is then claimed of their types.

| Function of `jdk.blood` | What it holds |
|---|---|
| `jdk_lang_types` | The top-level types of `java.lang`, which need no import |
| `jdk_wider` | For each type all that it also is, through every step, `java.lang.Object` apart |
| `jdk_closed` | The types that a function written in place never is: all but `java.lang.Object` and the interfaces that have, or may have, one abstract method. Two of them never match beyond what `jdk_wider` says |
| `jdk_final_types` | Final classes, records and enums |
| `jdk_package_types` | The top-level types of each package, in the form of `declares`. Apart from the rest, as they also make such a name certain under an import of the package on demand |
| `jdk_member_types` | For each type the member types that code below it sees, declared there or taken over (`java.util.HashMap`: `Entry`, `SimpleEntry`), in the form of `declares`. A type that may be taken over and sees none has a row without names, which says so |
| `jdk_answers` | For each type that code may take over, every method and field name found below it without saying where it is, those of `Object` apart |
| `jdk_on_any` | The methods of `Object`, which the rows of `jdk_answers` rely on |

`jdk_member_types` and `jdk_answers` also cover the types of other packages that `JDK_TAKEN_OVER` in
`Generate.java` lists: what code commonly extends or implements, as `java.util.logging.Handler` or
`javax.net.ssl.X509TrustManager`. A final or sealed class, or one without a public or protected constructor, is not taken over and
has no row of `jdk_answers`. A type without a row is not known by its names, so a row must be complete and may be
missing.

An interface that is in none of `jdk_closed` is one a function may be written as. Which types are interfaces is not
told otherwise, as the library has no place for it. Annotation types have no row and are in neither list of types.

## A newer version of a library or the JDK

For the JDK, change the `image` line in `pins.txt`, run the target and read the difference in `jdk.blood`, whose first
generated line names the version.

For a library, change the jar's line in `pins.txt` to the new version and its SHA-256 (of the file Maven Central
serves), run the target and read the difference. A new name under a receiver only makes the resolver less sure. A name
that left, or a package that stopped being quiet, makes it surer or less sure than before: that is the part to read.
