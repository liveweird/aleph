# library-data

Reads the jars of the libraries a Kotlin repository commonly uses and writes what the plugin is told of them, between
the marker lines of `server/pkg/aleph/lang/kotlin/libraries.blood`. The rest of that file is written by hand. What the
data is for and where it stops: [plugins.md](../../.claude/docs/plugins.md#what-a-language-tells-of-common-libraries).

```sh
make library-data
```

It needs Docker and make, as everything here does. No gate runs it: the committed file is what the gates test.

| File | What it holds |
|---|---|
| `pins.txt` | The container image, and every jar with its version and checksum |
| `Generate.java` | Which receivers and packages are listed, and how the Blood text is written |

Two containers run, one after the other. The first downloads the jars that `build/library-data/` does not have yet from
Maven Central and refuses one whose checksum is not the pinned one; it is the only one with a network. The second has
none and checks the checksums again before it reads a jar. Neither creates a Docker network.

A line that begins with `older` is an earlier major version whose packages have the same names. It adds to the quiet
packages' exceptions and to the answers, so that nothing is said that holds for the newer version only. The types of
`declares` come from the current version alone.

What it reads:

- **Quiet packages.** The packages of Ktor, Exposed and the kotlinx libraries, and which of the names that need no
  import each declares anyway. Those names are read from `defaults.blood`, so run it again after changing them.
- **Answers.** For each receiver, the members of its class and supertypes and the extension functions for them.
- **Declared types.** The classes of the packages that a file commonly imports whole.

## A newer version of a library

Change the jar's line in `pins.txt` to the new version and its SHA-256 (of the file Maven Central serves), run the
target and read the difference. A new name under a receiver only makes the resolver less sure. A name that left, or a
package that stopped being quiet, makes it surer or less sure than before: that is the part to read.
