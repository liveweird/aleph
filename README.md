# Aleph

A static code analyzer that shows how a codebase is really put together: its elements, the dependencies between them,
how tightly they are coupled, what changes together, and who knows which part. Kotlin first; languages and frameworks
are plugins.

Early development. The back end is written in [Blood](https://blood-lang.org/), a pre-alpha language, so Aleph runs in
containers and listens on `127.0.0.1` only.

## Development

You need Docker and `make`. Nothing else is installed on your machine.

```sh
make               # list every command
make backend-gate  # check, lint, test and build the server
```
