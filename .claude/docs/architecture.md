# Architecture

## Processes

- **API** (`server/apps/aleph-api`): serves the HTTP API and the web app. It never runs an analysis.
- **Worker** (`server/apps/aleph-worker`): indexes repositories, their history included (`indexing.md`). It is a separate process because a Blood
  runtime trap ends the whole process. It waits until the API has migrated the database, then records a heartbeat every
  15 seconds, looks for repositories in the mounted folder every 60 and for a waiting job every 2 (`operations.md`). It
  is one thread: long work beats between its steps.
- The API and the worker talk only through PostgreSQL. The worker records the repositories it finds; the API registers
  one of those and queues its index job (`persistence.md`).
- **Parser tools** (`tools/`, [syntax-format.md](syntax-format.md)): one per grammar: Java's, Kotlin's, and two for TypeScript and
  JavaScript. The worker's runner for them (`apps/aleph-worker/parser.blood`) starts them as subprocesses over a batch of files and
  reads a syntax-tree stream from their standard output. A file that crashes or hangs a tool costs that file, not the
  worker.

## Vocabulary

The core (`server/pkg/aleph/core`) knows elements, the containers that hold them, and typed dependencies. A plugin
declares its own kinds (`kotlin.class`, `kotlin.implements`) and maps each one to a shared category (`Type`,
`Realization`). Views and metrics that work for every language read the category; filters and rules can use the exact
kind.

## Plugins

A plugin is a **platform** (modules, packages and name resolution, shared by the languages on it), a **language** or a
**framework**. Each is a package under `server/pkg/aleph/lang/`; `server/pkg/aleph/plugins/registry.blood` is the only
file that names them. Shipped: the platforms `jvm` and `ecma` (npm
packages), and the languages `java`, `kotlin`, `typescript`, which reads JavaScript too, and `appsettings`, the settings
files of Spring and Quarkus.

`aleph.core.validate` checks that the plugins fit together; the API and the worker refuse to start when they do not.

A language reads one file into facts; its platform assembles the facts of all files into elements ([plugins.md](plugins.md)
"From files to elements"). Both are pure functions that the worker calls.

The contract, the categories, the kind tables and the steps for adding a language or framework are in
[plugins.md](plugins.md).
