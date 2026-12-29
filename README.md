# Aleph

A static code analyzer that shows how a codebase is really put together: its elements, the dependencies between them,
how tightly they are coupled, what changes together, and who knows which part. Kotlin first; languages and frameworks
are plugins.

Early development. The back end is written in [Blood](https://blood-lang.org/), a pre-alpha language, so Aleph runs in
containers and publishes its port on `127.0.0.1` only. It is not meant for a network: see `.claude/docs/security.md`.

## Development

You need Docker and `make`. Nothing else is installed on your machine.

```sh
make               # list every command
make up            # start Aleph on http://127.0.0.1:8098
make gate          # every check for the server, the contract and the web app
```

`make up` creates an administrator. Sign in as `admin@aleph.local` with the password `changeme-aleph`, then change it.
That password is public and works only in development; a production start needs `ADMIN_INITIAL_PASSWORD`
(see `.claude/docs/operations.md`).

To read your code, give Aleph the folder that holds your Git repositories. It is mounted read-only:

```sh
ALEPH_REPOS_DIR=~/Sources make up
```

Aleph then lists the repositories it finds there, and you choose which ones to add. Kotlin, TypeScript and
JavaScript are read today. Of Java it reads what each file declares and how hard its code is to follow, and not yet
what uses what.

| Read | For |
|---|---|
| `.claude/docs/model.md` | What Aleph measures, and why |
| `.claude/docs/decisions.md` | What was decided, by whom and for what reason |
| `.claude/docs/architecture.md` | Processes and vocabulary |
| `.claude/docs/plugins.md` | Plugins: categories, kinds, adding a language or framework |
| `BACKLOG.md` | What comes next |
