# Plugins

Everything Aleph knows about a platform, a language or a framework is in its plugin. The core
(`server/pkg/aleph/core`) names none of them: `make lint` fails when a file there does.

**Built** is the vocabulary: the declarations below and the rules that check them. Nothing is indexed yet. Everything
under "Planned" is a design, not code.

## Roles

| Role | What it does | Builds on | Syntax contract |
|---|---|---|---|
| `Platform` | Owns modules, namespaces and name resolution for the languages on it | Nothing: it is the root | None |
| `Language` | Reads the syntax trees of its files | A platform, or nothing when it is its own root | Required |
| `Framework` | Derives elements and dependencies from what the languages found, never from their trees | At least one language, directly or through a framework | None |

Shipped: `jvm` (platform) and `kotlin` (language). Java, Rust and Spring exist only as test data in
`server/pkg/aleph/plugins`, so that the vocabulary is not fitted to Kotlin alone.

## The declaration

`aleph.core.Plugin` is data:

| Field | Meaning |
|---|---|
| `id` | The prefix of every kind the plugin declares |
| `role` | See above |
| `version` | Starts at 1. Raise it whenever the plugin would find something else in the same code |
| `builds_on` | The plugins it needs |
| `file_extensions` | The files it reads |
| `element_kinds` | `id`, `category`, `at_top` and `contained_in` |
| `dependency_kinds` | `id` and `category` |
| `syntax` | The parser tool, the stream format and its version |

A plugin keeps its own words in the kind ids, and each kind has exactly one category. Views and metrics that work for
every language read the category; filters and rules can use the exact kind. A kind id is meant to be permanent once an
index can store it.

## Element categories

| Category | What it is | Can be directly inside |
|---|---|---|
| `Module` | A unit of build or deployment | `Module` |
| `Namespace` | A named group of declarations | `Module`, `Namespace`, `File` |
| `File` | A source or configuration file | `Module`, `Namespace` |
| `Type` | A type | `Namespace`, `File`, `Type`, `Extension`, `Callable`, `Value` |
| `Extension` | A block that adds members to a type declared elsewhere | `Namespace`, `File`, `Callable` |
| `Callable` | Something that can be called | `Namespace`, `File`, `Type`, `Extension`, `Callable`, `Value` |
| `Value` | Something that can be read | `Namespace`, `File`, `Type`, `Extension`, `Callable`, `Value` |

Containment is the place of declaration and is the only tree. The categories have no fixed order: a namespace can be a
block inside a file. Only a module kind may set `at_top`, and an empty `contained_in` then means "only at the top".

## Dependency categories

| Category | The source |
|---|---|
| `Import` | names the target so that it can use it |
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

## Naming kinds

- An id is the plugin's id, a dot and a word in lower case with underscores.
- An element kind takes the language's own name for the declaration (`function`, `method`, `enum_constant`, `struct`).
  A unit that a build tool defines names the tool (`gradle_module`, `cargo_package`).
- A dependency kind names the relation, so that "source, word, target" reads: `imports`, `implements`,
  `annotated_with`. A type written at one place is `<place>_type`, with the plugin's word for the place
  (`property_type`, `field_type`, `parameter_type`, `return_type`, `bound_type`). A relation that holds for one sort of
  target names it (`extends_interface`, `references_callable`).
- One idea has one word in every plugin, even where the keyword differs: `instantiates`, not `constructs`; `imports`,
  not `uses`. A plugin gets its own word only for a relation the others do not have (`delegates_to`, `permits`,
  `invokes_macro`).

`validate` checks one part of this: a word that two plugins use has one category in both, among element kinds and among
dependency kinds. The rest is for review.

## What is checked

`aleph.core.validate` runs when the API and the worker start, and they refuse to start on any finding:

- Plugin ids and kind ids are unique, and a kind id starts with its plugin's id.
- A version is at least 1.
- No two plugins claim one file extension.
- A word that two plugins use for a kind has one category in both.
- A language has a syntax contract; a platform and a framework have none.
- A platform builds on nothing. A framework has a language among the plugins it builds on.
- `builds_on` names known plugins, has no cycle and ends in one root.
- A language finds a `File` kind and a `Module` kind in itself or in what it builds on.
- `contained_in` names only kinds of the plugin or of plugins it builds on, directly or through others.
- The categories fit the table above, and only a module kind sits at the top.
- Following containers from any kind reaches one that can sit at the top.

`server/pkg/aleph/plugins/conformance_tests.blood` runs the same rules over the shipped plugins and the Java, Rust and
Spring fixtures together. It also requires that every category has some plugin's construct.

## Kind tables

### `jvm`: platform, shipped

It declares no dependency kinds.

| Kind | Category | Sits in |
|---|---|---|
| `jvm.gradle_module` | Module | top, `jvm.gradle_module` |
| `jvm.source_set` | Module | `jvm.gradle_module` |
| `jvm.loose_sources` | Module | top, `jvm.gradle_module` (files outside any source set) |
| `jvm.package` | Namespace | `jvm.source_set`, `jvm.loose_sources` |
| `jvm.external_group` | Module | top (external packages that share their first two name parts) |
| `jvm.external_package` | Namespace | `jvm.external_group` |
| `jvm.external_type`, `_callable`, `_value` | Type, Callable, Value | `jvm.external_package`, `jvm.external_type` |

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

| Dependency kind | Category |
|---|---|
| `kotlin.imports` | Import |
| `kotlin.extends` | Inheritance |
| `kotlin.implements`, `.extends_interface` (interface to interface), `.delegates_to` | Realization |
| `kotlin.extension_of` | Extension |
| `kotlin.property_type`, `.parameter_type`, `.return_type`, `.aliases`, `.uses_type` | TypeUse |
| `kotlin.calls`, `.instantiates` (the target is the type), `.references_callable` | Call |
| `kotlin.reads`, `.writes` | Access |
| `kotlin.annotated_with` | Annotation |

Lambdas, anonymous functions, parameters, locals and accessors are not elements; what they contain belongs to the
enclosing element. Annotation arguments are constants, so nothing is declared in them.

### `java`: test data only, builds on `jvm`

| Element kinds | Category |
|---|---|
| `java.file` | File |
| `java.class`, `.interface`, `.enum`, `.record`, `.annotation_type`, `.anonymous_class` | Type |
| `java.method`, `.constructor`, `.initializer` | Callable |
| `java.field`, `.enum_constant`, `.record_component` | Value |

| Dependency kinds | Category |
|---|---|
| `java.imports` | Import |
| `java.extends` | Inheritance |
| `java.implements`, `.extends_interface` | Realization |
| `java.field_type`, `.parameter_type`, `.return_type`, `.throws`, `.permits`, `.uses_type` | TypeUse |
| `java.calls`, `.instantiates`, `.references_callable` | Call |
| `java.reads`, `.writes` | Access |
| `java.annotated_with` | Annotation |

Where its kinds sit has not been checked against the Java grammar as closely as Kotlin's.

### `rust`: test data only, its own root

| Element kinds | Category | Sits in |
|---|---|---|
| `rust.cargo_package`, `rust.crate` | Module | the package at the top, the crate in a package |
| `rust.module` | Namespace | crate, module, file |
| `rust.file` | File | crate, module |
| `rust.struct`, `.enum`, `.union`, `.trait` | Type | file, module, function |
| `rust.type_alias` | Type | file, module, function, impl, trait |
| `rust.impl` | Extension | file, module, function |
| `rust.function`, `.macro` | Callable | file, module, function, impl, trait |
| `rust.const`, `.static` | Value | file, module, function, impl, trait |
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

Rust has no `Inheritance` kind.

### `spring`: test data only, a framework on `java` and `kotlin`

A framework fact is an ordinary element or dependency of the framework's kinds, placed under the language element it was
derived from.

| Element kind | Category | Sits in |
|---|---|---|
| `spring.bean` | Value | a class, or a `@Bean` method |
| `spring.endpoint`, `.event_listener` | Callable | the handler |
| `spring.entity` | Type | the class |
| `spring.config_file` | File | a source set |
| `spring.config_property` | Value | a configuration file |

| Dependency kinds | Category |
|---|---|
| `spring.injects`, `.publishes` | Wiring |
| `spring.reads_property`, `.binds_properties` | Access |

## What fits badly

| Construct | Exact kind kept | Neutral view shows | Lost or approximate |
|---|---|---|---|
| Kotlin top-level function | `kotlin.function` in a file | A callable | Its JVM facade class; matters only when Java calls it |
| Kotlin type alias | `kotlin.type_alias` | A type with an `aliases` type use | Member lookup follows one step |
| Kotlin extension function | `kotlin.function` and `extension_of` | A callable that extends a type, not folded into it | Whether a member shadows it |
| Kotlin `expect` and `actual` | Modifiers (planned) | Two unrelated elements | The link between them |
| Kotlin operator and implicit-receiver calls | none | Nothing, or an unresolved name | Invisible in syntax |
| Java package-private, `protected` | Modifier words (planned) | Namespace and subtype visibility | `protected` also reaches the package |
| Java annotation processors | `java.annotated_with` | An annotation edge | What the processor generates |
| Java module (`module-info`) | not modelled | Nothing | A deployment unit declared in a source file |
| Rust `impl` | `rust.impl` | An extension block beside the type | Readers expect the methods under the type |
| Rust macro | `rust.macro`; calls as `invokes_macro` | A callable | Code inside invocations is raw tokens; needs its own unresolved reason |
| Rust lifetimes | none | Nothing | They carry no dependency between elements |
| Rust field mutability | none | Unknown | Mutability belongs to the binding |
| Rust `pub use` | `rust.reexports` | An import | It also creates a name |
| Rust `pub(in path)` | Modifier text (planned) | Namespace visibility | The exact reach |
| Spring bean | `spring.bean` | A value under its class | It is a run-time object |
| Spring entity | `spring.entity` | A type under its class | The same class seen as a table; type counts must take language kinds only |
| Conditional and library beans | `spring.injects` | A candidate or unresolved dependency (planned) | Profiles and auto-configuration |

## Open design questions

- **Files that no language claims.** `spring.config_file` and `spring.config_property` come from `.yml` and
  `.properties` files. A framework reads no syntax trees and claims no file extension, so nothing can read them. A
  framework needs a way to read such files; how is not designed.

## Planned

None of this exists in code. Each part lands with its first production caller, because `make lint` fails on anything
only tests use.

**The plugin's functions**

| Part | Form | Owner |
|---|---|---|
| Default-import tables, visibility words | Data in the plugin's package | Language |
| `extract(file, tree) -> FileFacts` | Pure function, one file, no other input | Language |
| `layout`, `declare`, `link`, `resolve` | Pure functions over the `FileFacts` of every language on the platform | Platform |
| `derive(facts) -> facts` | Pure function over stored facts, not trees | Framework |
| Binding a plugin id to its functions | An `if` chain in `plugins/registry.blood` | Registry |

`FileFacts` will be the core's contract between a language and its platform: namespace, imports, declarations and
references. A language without a platform supplies the platform's functions itself. No `dyn` is needed: the platform's
symbol table is a concrete type wrapped in an enum in the registry, and a second platform adds a variant.

**Vocabulary that is not yet declared**

| Planned enum | Values | What it says |
|---|---|---|
| `Visibility` | Public, Module, Namespace, Subtypes, Private | Who can see an element |
| `Abstractness` | Abstract, Open, Final | Whether it can be extended or overridden |
| `Origin` | Written, Generated, Synthesized | Written by hand, generated into the repository, or declared by a rule and without source |
| `Certainty` | Exact, Container, Candidate | The target, something inside the target, or one of several targets |
| `Unbound` | NotFound, ReceiverUnknown, TooMany | Why a reference stayed unresolved |
| `Level` | Module, Namespace, File, Declaration, Member | The level a graph is drawn at |

Each element will also carry `is_mutable`, `is_static`, `is_test` and the language's own modifiers.

**Later checks:** `check_file` and `check_revision` on the facts of every index (kind declared, parent kind allowed,
keys unique, no more than eight candidates, framework facts with evidence), and a corpus beside each language with one
test per kind-table row. Measures that count syntax (complexity) will read a table from syntax node types to neutral
constructs, declared by the plugin.

## Adding a language or framework

1. Write its kind table here first, with what fits badly. Do not force a construct into a category that says something
   else; say so in the table instead.
2. Create the package under `server/pkg/aleph/lang/` with `caps: []`, a `manifest()` and a test file that states the
   whole table. Languages that share modules and packages share a platform.
3. Set the role, `builds_on`, version 1, file extensions, and for a language the syntax contract.
4. Name the kinds by the rules under "Naming kinds": the same relation keeps the name it already has.
5. Add it to `server/pkg/aleph/plugins/registry.blood` and that package's dependencies. It is the only file that names
   concrete plugins.
6. When a language or framework that exists as test data is built, move its fixture into the package and delete the
   fixture.
7. Run `make backend-gate`.
