# Third-party notices

Aleph's own code is under the MIT licence in [LICENSE](LICENSE). The container image also holds the code listed here. It
is not kept in this repository: the image build fetches it at the pinned commits of `tools/aleph-syntax/sources.pins`,
and copies the licence texts to `/usr/share/licenses/aleph-syntax/`.

| Component | Where it is used | Licence | Copyright | Text in the image |
|---|---|---|---|---|
| [tree-sitter](https://github.com/tree-sitter/tree-sitter) | compiled into every `parse-*` program | MIT | Max Brunsfeld | `tree-sitter.txt` |
| ICU headers that tree-sitter carries in `lib/src/unicode/` | compiled into every `parse-*` program | Unicode (ICU) | Unicode, Inc. and others | `tree-sitter-unicode.txt` |
| `endian.h` that tree-sitter carries in `lib/src/portable/` | compiled into every `parse-*` program | public domain | Mathias Panzenböck | stated in the file itself |
| [tree-sitter-java](https://github.com/tree-sitter/tree-sitter-java) | the Java grammar in `parse-java` | MIT | Ayman Nadeem | `tree-sitter-java.txt` |
| [tree-sitter-kotlin](https://github.com/fwcd/tree-sitter-kotlin) | the Kotlin grammar in `parse-kotlin` | MIT | fwcd | `tree-sitter-kotlin.txt` |
| [tree-sitter-typescript](https://github.com/tree-sitter/tree-sitter-typescript) | the grammars in `parse-typescript` and `parse-tsx` | MIT | Max Brunsfeld | `tree-sitter-typescript.txt` |
| [tree-sitter-yaml](https://github.com/tree-sitter-grammars/tree-sitter-yaml) | the YAML grammar in `parse-yaml` | MIT | tree-sitter-grammars contributors, Ika | `tree-sitter-yaml.txt` |

The image is Google's distroless image of Debian packages, whose licences are in `/usr/share/doc/`. The `C.UTF-8` locale
added to it is Debian's too, from the GNU C Library (`libc6`).
