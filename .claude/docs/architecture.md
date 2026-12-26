# Architecture

## Processes

- **API** (`server/apps/aleph-api`): serves the HTTP API and the web app. It never runs an analysis.
- **Worker** (`server/apps/aleph-worker`): will index repositories. It is a separate process because a Blood runtime trap
  ends the whole process. It waits until the API has migrated the database, then records a heartbeat every 15 seconds.
- The API and the worker talk only through PostgreSQL.
- **Parser tools** (`tools/`, planned): one per language. The worker runs them as subprocesses with a time limit and reads
  a syntax-tree stream from their standard output. A tool that crashes or hangs costs one file batch, not the worker.

## Vocabulary

The core (`server/pkg/aleph/core`) knows elements, the containers that hold them, and typed dependencies. A plugin
declares its own kinds (`kotlin.package`, `kotlin.implements`) and maps each one to a shared category (`Namespace`,
`Inheritance`). Views and metrics that work for every language read the category; filters and rules can use the exact kind.

## Adding a language or framework

1. Create a package under `server/pkg/aleph/lang/` with `caps: []` and a `manifest()` that returns `aleph.core.Plugin`.
   A framework sets `role: .Framework` and names its language in `builds_on`.
2. Add it to `server/pkg/aleph/plugins/registry.blood`, the only file that names concrete plugins.
3. A language also names the parser tool and the version of the syntax-tree format it reads.

`aleph.core.validate` checks that the plugins fit together; the API refuses to start when they do not.
