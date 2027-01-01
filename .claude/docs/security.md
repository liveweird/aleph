# Security

Blood's cryptography, argon2 and SHA-256 included, is unaudited, so Aleph is for the local machine only.

## Who can reach what

| What | Who can reach it |
|---|---|
| The API and web app, port 8098 | Processes and browsers on this machine, through the published port. **Every other container on Docker's default bridge**, directly |
| Vite, port 5184, only while `make dev-web` runs | The same two |
| PostgreSQL, port 5432 | The services of the stack and, while it runs, `make dev-web` with every npm package in it: PostgreSQL listens on 127.0.0.1 inside their shared network namespace, and no port is published |
| The worker | Nobody: it listens on nothing |

Compose publishes its ports on 127.0.0.1 only. That is not the same as the API listening there: inside Docker it listens
on 0.0.0.0, or the published port would not reach it. A container on the default bridge can send any `Host` and
`Origin` it likes, so the request checks below do not stop it: sign-in does. Outside Docker the API listens on 127.0.0.1
unless `ALEPH_HTTP_ADDR` says otherwise.

The database password is in this public repository. It protects nothing: what protects the database is that only the
stack's own services can connect. Whoever can run `docker exec` on this machine can read and change everything.

## Requests refused before they are handled

`apps/aleph-api/perimeter.blood` runs before any route's handler and before the static files. The answers are problems with the
usual headers.

| Check | Where | Answer |
|---|---|---|
| The `Host` name is `127.0.0.1`, `localhost`, `[::1]` or listed in `ALEPH_ALLOWED_HOSTS` | every path | 421 |
| `Sec-Fetch-Site` is not `cross-site`, and an `Origin`, if sent, names an allowed host | `/api/` | 403 |
| A request with a body says `Content-Type: application/json` | `/api/` | 415 |

- The first stops DNS rebinding: a page on a foreign name that resolves to this machine still sends that name. Names are
  compared without the port, without regard to case and with one trailing dot dropped. The HTTP server itself refuses
  two `Host` headers, or none in HTTP/1.1, with a 400.
- The other two stop a foreign page from posting to the API, so it cannot lock accounts out or keep the server busy. A
  form can only send other media types, and a script that sends JSON across origins needs a preflight, which the API
  never grants.
- A page on another port of this machine passes the `Origin` check, which compares host names only. The media type rule
  and the missing CORS headers still keep it from posting.
- A request without these headers, from a script or a command line, passes. It is not a browser acting for somebody
  else.

Each reason is recorded at once, then at most once a minute with the number of requests refused since. A count is
written with the first request after its minute, so the health check brings it out within seconds. A restart loses it.

## Response headers

Every response the app answers carries `Content-Security-Policy` (`app.blood`), `X-Content-Type-Options`,
`X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` and
`Cross-Origin-Resource-Policy`, and everything under `/api/` `Cache-Control: no-store`. `app_tests.blood` pins the
values.

## Containers

Every service drops all capabilities, cannot gain new privileges, and has a limit on processes and on log size. The API
and the worker run as uid 10001 with a read-only file system, the database as its own user, and the namespace holder as
`nobody`. `web/src/test/infrastructure.test.js` holds the Compose files to this.

What is missing: the API, the worker and PostgreSQL share a network namespace on Docker's default bridge, so each can
**open connections outwards**, though none needs to. Only the worker has a memory limit; the API and PostgreSQL have
none, no service has a processor limit, and the database volume has no size limit.

## The repositories folder

The worker reads one folder of the host, `ALEPH_REPOS_DIR`, mounted read-only (`operations.md`). The API has neither the
mount nor a path. Whoever can write into that folder chooses what the worker reads there, so the scan
(`apps/aleph-worker/candidates.blood`) refuses each way the Git library could be led out of it, and a name that could
be read as another:

| Reason | What |
|---|---|
| `GIT_FILE` | `.git` is a file that points elsewhere (a worktree, a submodule) |
| `COMMONDIR` | a `commondir` file, which moves objects and refs elsewhere |
| `ALTERNATES` | `objects/info/alternates`, which borrows objects from elsewhere |
| `SYMLINK` | a link for a folder, for `.git`, for what the library opens by name (`HEAD`, `config`, `packed-refs`, `shallow`, `objects`, `objects/info`, `objects/pack`, `refs`), or among the entries of the git directory, of `objects`, of `objects/pack` or of `refs` |
| `UNREADABLE` | a folder or one of those files the worker may not read, or a name in the git directory or those three folders that is not UTF-8, which cannot be asked about |
| `UNSAFE_NAME` | the location could be read as another (below). It outranks the other reasons |

It asks for each of the names it opens, not for what a listing spells, because on a case-insensitive disk the library
opens `Alternates` when it asks for `alternates`. A link anywhere in the git directory counts, because `HEAD` may name
`evil/passwd`, with `evil` a link to `/etc`. `hooks` is no exception, although some tools link it: the library takes
`ref: hooks/x` as well.

A link in the mounted folder itself is listed, as refused, only when it may lead to a repository. The worker follows it
with `lstat` and `readlink` inside the mounted folder only: it lists a link to a folder, and leaves out a link to a file,
to nothing or in a circle. Where a link leaves the mounted folder, the worker does not look, so it lists that one too.

What the scan does not cover:

- Links deeper down, such as one loose object or one ref under `refs/heads`. The library follows them, so the index job
  looks for them (below).
- What `HEAD` and other symbolic refs name. The index job resolves it, and follows only names under `refs/`.
- A change after the scan. A row says how a folder looked, so the index job checks again, every folder on the path
  included.
- A very large folder is listed whole, in memory, and a filesystem that stops answering stops the worker's only thread,
  its heartbeat with it.

### What the index job checks

Before it reads a byte, the job applies the scan's rules again, walks all of `objects` and `refs` for links, bounds
the pack indexes, requires every step of `HEAD` to stay under `refs/`, and opens the repository so that the library
looks nothing up (`indexing.md` "What it checks again"). After the last file it checks everything once more, the identity
of the folders from the mounted one down to the git directory included.

What is left: the library opens files by name after the checks, and the second check sees only what is there when it
runs. So whoever can write into the folder during a job can swap `objects` or `refs` for links and back in between, and
nothing notices. Through such a link the job can read another repository that lies in the worker's container, a
neighbour under the mounted folder included, and record its file paths and sizes as this one's, where everybody who is
signed in sees them. Only what reads as a Git object or ref can end up in a revision, and no error text is recorded.

The worker's memory is limited (`operations.md`): the Git library reads some files whole, and a repository that asks for
more ends the worker, not the machine.

### The address of the repository

To link to the source control, the job reads the `url` of the remote `origin` from the `config` of the git directory
(`apps/aleph-worker/remote.blood`). A remote often holds a user name and a token.

- Only that file is opened, without following a link, and at most 256 KiB of it. `include` and `includeIf` are not
  followed and `insteadOf` is not applied. A larger file, one that changes its length while it is read, a line that
  goes on in the next one or anything else that cannot be understood proposes no address.
- Nor does a `url` of `origin` that a `#` or `;` cuts with no blank before it, or with an `@` in what is cut off. Git
  reads `https://bot:12/s3cr3t` out of `https://bot:12/s3cr3t#x@host/repo`, which is half a password with no `@` left to
  drop it by.
- The userinfo is dropped in memory, before anything is written (`aleph.core.remote_web_address`). The remote as it was
  is neither stored nor logged, and no error text holds it. The log says only whether an address was found.
- A stored address is `http://` or `https://`, a host, maybe a port, and a path, of a small set of ASCII characters: no
  userinfo, no query, no fragment. A check of migration 14 holds the database to the same, whoever writes to it, but for a
  port above 65535, which only the code refuses.
- A secret is recognised by where it stands. What a remote has as its host or in its path is taken to be none.
- An administrator may set another address (`setRepositorySourceControl`). It is held to the same form, and userinfo
  there is refused, not dropped. A refused value may hold a token, so it is repeated in no answer and written to no log.
  An accepted one is written to the audit trail, with the one it replaces.
- **Whoever can write into the repositories folder chooses where detected links lead.** An address on one of the five
  well-known hosts (`aleph.core.host_kind`) is linked for every user after the next index, with no administrator asked and
  nothing in the audit trail. So the label of a link names the whole repository. Any other host has no links until an
  administrator says what kind it is.
- The race above ("What is left") holds for `config` too: a folder swapped for a link and back can give a repository the
  address of a neighbour.

### What the API takes and shows

- Every signed-in user lists and reads repositories, their index jobs and their revisions, with the paths of the files
  and the first line of the commit message. Of the history they see only whether it is there and how many commits and
  changes it has; the names and emails of authors and co-authors are stored and not served. They also read everything
  the analysis found: every element with its name, signature, modifiers, lines and key (which holds paths, names and
  parameter types); every dependency with the files and lines it is written at; the names that resolved to nothing; the
  id of the user who requested each job; and the versions of the parser and the plugins. So whoever has an account knows
  the shape of every registered repository. There are no rights per repository. Only an administrator sees the
  candidates, registers, renames and removes a repository, sets where its source is shown, and requests and cancels
  index jobs.
- A key is what finds an element again (`locateElement`): text from the repository that a client sends back, compared
  byte for byte in a bound parameter. One that is empty, over 700 characters, holds a NUL or is not UTF-8 is a 400, and
  so is one half of a surrogate pair alone, which the JSON decoder would otherwise read as U+FFFD, another key.
- Every signed-in user also sees where each repository is hosted: the address that counts and the one detected. Aleph
  serves no source; who may read it there is for the host to decide.
- The address and the paths are text from outside, so the web app writes a link only through the checks of
  [source links](web/source-links.md) "Writing the address", opens it without a referrer and asks the host for nothing.
  Who follows a link tells the host the path, the lines and the commit, over `http` in the clear.
- A repository is registered with the location of a candidate with status `OK`, compared as stored; any other is a 409
  (`repository-not-a-candidate`). So the API takes no path of the host and none of its own making, and answers only with
  locations relative to the mounted folder.
- A folder name is chosen by whoever can write into the folder, so a location is text a client shows as text, markup
  included.

### Names that could be read as another

A name that is shown to people is held to one rule (`server/pkg/aleph/core/names.blood`). It holds no control
character, bidirectional control, line or paragraph separator or invisible character (U+00AD, U+200B, U+2060 to U+2064,
U+FEFF and the tag characters U+E0000 to U+E007F), and something of it can be seen. U+200C and U+200D are allowed,
because some scripts and emoji need them. Flags spelled with tag characters are refused with the rest.

- A repository's name or a user's name that breaks the rule is a 400.
- A folder whose location breaks it is recorded by the scan as `UNSAFE_NAME` and cannot be registered. The API writes
  such characters out as `\uXXXX`, one above U+FFFF as its surrogate pair, for display only. The audit trail writes them
  the same way.
- Not covered: names are not normalized to NFC, because Blood's library has no normalization to call. A name composed
  of other code points (`é` as one or as two) is another name. Nor are letters that look alike across scripts, or a
  difference made only of the two allowed joiners.

## Hostile source files

The files of an indexed repository are untrusted, and the parser that reads them is C code. A `parse-*` program reads them
first and then confines itself: it can write to its two outputs and use memory and processor time within limits, and it
can do nothing else. It cannot open a file, reach the network or the database, start a program or trace another process.
[syntax-format.md](syntax-format.md) "The sandbox" has the steps and the limits.

A file that takes the parser over can still:

- make the run report anything about itself and about the files parsed after it, which end up in that repository's
  results;
- read the other files of the same run, which the worker therefore never mixes between repositories;
- fill the pipes and use up its limits, which the worker bounds;
- attack the kernel through the few calls that are left.

The worker runs the parser on every file a language plugin reads, in batches of one repository at a time, and a file
of a plugin of data, such as a settings file, in a run of its own. It gives the tool an
environment with nothing but the locale, so that the database password is not in its memory, reads its output through a
capped pipe and checks everything in it ("Running a batch" in the same document). A run is bounded by:

- per file, 1 MiB, 2,000,000 nodes, a depth of 2,000 and 10 seconds; for the run, 512 MiB of address space on top of its
  files, and processor time;
- per batch, 50 files or 4 MiB, a minute and a second for each MiB, and the bytes of output;
- per job, 30 minutes for each pass of a language, an hour in all, and 100 files that broke the reading.

### What bounds the analysis, and what does not

The worker's own reading of the trees is bounded by what the parser let through, by the limits on settings files,
modules, elements and rows (`indexing.md`), and by the 3 GB of its container. A job checks the clock and listens for a
stop **between files only**: the work on one file cannot be interrupted, and a file written to be slow can hold the
worker, which runs one job at a time, far longer than the file's size suggests: a generated 1 MiB file took 109 s,
where ordinary files take milliseconds. The cap on rows keeps a job from filling
the disk without end, but it is high: at the cap, one job still writes an estimated 10 GB. Nothing bounds the disk the
database takes over all revisions: a failed or replaced revision stays for at least 10 minutes, and is swept only while no job
waits.

### Text from code

Names, signatures, keys, notes and paths are chosen by whoever wrote the repository. A path over 1,024 bytes is left
out and counted. The others are cut to the length of their column before they are stored
(`apps/aleph-worker/results.blood`, a digest keeps two long ones apart), and NUL, which the database cannot hold, is
replaced. Other control and invisible characters are stored as written. The web app renders
them as text, never as markup, and writes out what cannot be seen by one rule (`web/src/utils/hiddenText.ts`); another
client has to do the same.

## Settings files

The settings files of a repository hold passwords. What Aleph promises: **no value of a setting is stored, logged, shown
or put into an error.** The parser tool writes where a value stands and never its text; the worker reads the name of a
setting and nothing else of it ([plugins.md](plugins.md) "appsettings"). Of a YAML file the worker also reads for
itself where a key can stand, so that neither a grammar that recovers from an error nor a tool that a file has taken
over makes a line of a value into a name. Each settings file is parsed in a run of its own, so that a tool that one
file has taken over holds no bytes of another to write into the numbers of list entries. Every file named
`application`, `application-*`, `bootstrap`, `microprofile-config` or `microprofile-config-*` with one of the three extensions is read, in any
folder, also an Argo CD or Helm `application.yaml`, a Kubernetes Secret or Rails' `config/application.yml`: the names
of its keys are stored, its values never. The worker leaves no core file
(`ulimits: core: 0`), and the parser gives up core dumps before it reads a file.

**What an annotation is given** may hold a password too: the default of `${app.password:hunter2}`, an expression, a
query. The owner's line: *"Names only: an endpoint's method and path, a bean or qualifier name, a settings key, a
profile name. Never defaults, expressions, queries, or any settings value."* On 2026-12-31 the owner added the names of
tables: a table is an element, and of a query's text only the names of tables and classes in it may be stored. **What the constructor of a supertype is
handed**, as in `object Users : Table("users")`, is held as what an annotation is given is (a default of Claude's). The
readers of Java and Kotlin keep the
texts in memory from the reading of a file to the end of its linking (`FileFacts.annotations`, `FileFacts.handed`,
`FileFacts.passed`, `FileFacts.constants`), and in no table. A
text over 256 bytes is not copied, but for what a framework asks for (below) and, at the join, for a value that is
followed and a constant that is wanted: those are copied up to 8,192 bytes, until the turn of their file ends. What
shows the facts shows no text. What is held across files is at most 256 bytes: of a constant that the path of an
endpoint names, by its element, its written parts and the elements of the constants of other files that it names, of at
most 4,096 constants, and the text put together from them, from the round that reads the parts to the end of the join
(`aleph.core.HeldTexts`).

**The text of a query** is what a call or an annotation is given that a framework asked for by name, also where a
call passes a local that is declared with the text, and where it names a constant of its own file, alone, among texts
joined by `+` or through such a local ([plugins.md](plugins.md) "What is asked for"): `jakarta`,
`spring` and `jdbc` ask for the queries they read ("Queries written as text"), and `quarkus` for what Panache is given by
`find`, `list`, `stream`, `count`, `delete` and `update`. Those are ordinary names, so the first text of any such call
in every Java and Kotlin file is held, a query or not (`cache.find("..")`): it is looked at only where the call leads to
a repository or an entity of Panache. Such a text may hold a password, in a literal or
a comment. It is kept up to 8,192 bytes, and at most 512 such texts for a file: each call that is given a text,
each text that an annotation gives and each constant that is read counts as one, and past that an annotation's text is read as any other, up to 256 bytes, and
the revision counts what was not read so (`QUERY_TEXTS_CUT`). It is
held as any value of an annotation is: shown by nothing, dropped with the outline of the file, and in no table, line of
the log, error, note or evidence. A reader that takes the text apart gives names only: a row names a table that the
repository maps, and a name that none maps is listed with the unresolved names, as it stands where a table does in the
query. A query that puts a word of a secret where a table stands would put that word in the list, so nothing else of a
text is kept than what stands at such a place. Of a text for Panache the first word is compared as well, and a
`delete` is put before one that starts with `from`; what is no whole statement gives no name at all. Where databases do not agree on where a literal or a comment ends, the text is refused
whole, as is a rare form of a statement that would need a rule of its own, and nothing that brackets hold is read but a
plain name ([plugins.md](plugins.md) "`framework/queries`"). Beyond ASCII a name is at most 24 letters and digits to a
part. A canary job with the shipped plugins holds this, and one in which the job fails as it saves the rows
(`apps/aleph-worker/secrets_tests.blood`); both compare without case.

**The text of a constant** is copied where a call or an annotation that is asked for writes a name that is the
constant's, whichever class of the file declares it, and so is what that constant names in turn, four deep. The names
of the calls are ordinary, so `cache.find(KEY)` copies the text of every constant `KEY` of its file, and any annotation
written `@Query` does, Spring Data's or not. For a query only constants of the same file are read, never one of another;
a constant that nothing so names is not copied, nor one that is not final. Which constant a name means is decided by the platform's
link, which must be exact; in Kotlin a name inside a class that takes over a type from outside is linked to the file's
own declaration, so there the text may be one that the query does not hold. Only the second of the two readings of a
file copies any of this for a query, and it is dropped as the linking of the file ends. The text that is put together from the parts
lives only while a framework reads it, and gives names by the rules above.

**The constants of a path.** On 2027-01-01 the owner allowed the text of constants to be held in memory across files
while a revision is indexed; only names are stored. The first reading copies none. Where the path of an endpoint is
written with a name, the file is read again at the join, and of a mapping annotation's `value` and `path` the texts
and the names are told. The platform says which declaration each name means, by the lookup of the second reading; only
one exact link is followed, and for this a name inside a class that takes over a type from outside, or one that cannot
be told apart, is refused: a bare one unless what it was found to mean is declared in that class or one inside it, a
qualified one unless one of them declares its first name; in Kotlin a class whose companion takes over such a type
counts too. A file that declares such a constant is read again too, and of it only the constants of the wanted names
are copied, and what they name in that file, four deep: so of a file that declares `PATH` twice in two classes both
are copied, and the one that is meant is read. Only a constant that the compiler puts in place is read (in Java a
final `String` field with its value, in Kotlin a `const val`). At most 1,024 files are read again for their endpoints
and as many for constants in each round, no more than 4,096 constants are held or asked, three rounds follow constants
from file to file, so that a path leads through at most three constants of other files, and the revision counts the
files that a bound cut (`PATH_CONSTANTS_CUT`; not a text over 256 bytes, nor a chain over four deep in one file). The
annotations whose values are followed are told by their written simple name here, and their package only after the
link: so one of another package that is written the same, as Retrofit's `@Path`, is followed too. The file of a
constant that it names is then read, and the text held to the end of the join, though no element comes of it. A text
is put together whole or not at all, and it goes whole through the function that gives the path of an endpoint, as a
written one does, and nothing else of it is kept.

One function takes a placeholder apart and
gives key names only (`framework/spring/placeholder.blood`): what follows the colon of a placeholder is passed over to
find where it closes, and nothing is read from it or kept of it. A name that no file defines is stored only where it is
written as a key is (letters of the usual scripts, digits, `.`, `-`, `_`, and no long run like a token), without what
stands in brackets, which may be a key of a map and so a value. One function gives the path of an endpoint
(`framework/routes/path.blood`): of `{id:[0-9]+}` and `${key:default}` it keeps what stands before the colon, and a text
that is no path, or looks like an address or a query, it does not keep. One function gives the name of a table
(`framework/tables/name.blood`), for each of catalog, schema and name: of ASCII only letters, digits, `_`, `$` and `-`, at most 128
bytes, without the quotes around it. Anything else is not kept, a constant is not followed there, and nothing is read of what
`@Column` or `@JoinColumn` are given, or of Hibernate's `@SQLDelete`; of `mappedBy` and `targetEntity` on a relation only
that they are there. Exposed's framework reads the one argument that names a table, split at its dots, and what an object
hands to a class of the repository: of that only the texts that pass the rule are kept, and only for the join of the
files, where the one at the place that the class takes becomes the name. Of Kotlin code the texts that hold a word of SQL are read too, wherever they stand, since code on Exposed keeps its SQL
in functions and constants (`FileFacts.written`). They are held as what an annotation is given is, and dropped with the
file. Only names of tables that the code declares are told of them; a name that no table has is kept only of a whole
statement that Exposed is seen to run and that nothing is put into, and only where a table stands in it: a value put in
may hide where a comment or a quoted text starts. A text with a part that is not read, such as an escape that is not
followed, is not read at all. A framework's note has the form `@Name, @Name`
or `name()`, and
the worker drops a row whose note is anything else; an element of a framework whose evidence is anything else is not
made. A written type leaves out texts and what the parser could not read, so that a broken annotation puts none into a
signature. No text of an annotation reaches a table, a line of the log, an error or an answer; a test indexes a
repository whose defaults, expressions, queries and values hold a marker, in Java and in Kotlin, and looks for it in
every table and in the log. Its queries hold the marker in literals, comments, the names and values of parameters, a
text over the bound and texts that are not read, in constants that are read, and where a table would stand in those that
must not be: one that nothing names, one that is not final and one of another file; a second test reads them with asking turned on and looks in what the
facts show of themselves, in what the frameworks are led to and offer, in the elements and notes, and in the rows of
dependencies and of unresolved names, both those that the names lead to and those that the frameworks add.
The paths of some of its endpoints, in Java and in Kotlin, name constants of other files, with the marker where the path rule refuses it, in a
constant that no mapping names, in one of the same name of another class, in one that is not final and a `val`, in
one imported under another name, in one with a template, in one of a full name that two modules declare, in one over 256 bytes, in a file with a syntax error and in values of a mapping that are
not followed; a test of the join reads them too and looks in the elements, the notes, the leads and what the facts show
of themselves (`plugins/endpoints_pipeline_tests.blood`).

What is left:

- A key that is itself a secret, or a default written where a key belongs (`${hunter2}`), is a name and is stored as
  one. So is the key of `${user:password}`: `user`.
- A default after anything but a colon is part of the name: a program that sets another separator writes
  `${pwd-hunter2}`, and `pwd-hunter2` is written as a key is. So is the shell's form `${PWD-hunter2}`. It is stored as
  a name that no file defines.
- A secret written as a part of an endpoint's path (`/hook/hunter2`) is a path, and is stored as one. So is one that a
  constant of any file puts there, where a mapping names that constant.
- A secret written where the text of a query takes a table to stand (`from hunter2`, `update hunter2 set`, Panache's
  `find("from hunter2")`) is a name, and is stored as one, as a table that no code maps. So is one that a constant puts
  there: `"delete from " + NAME` stores the text of `NAME`, and `"from t_" + SUFFIX` stores `t_` and that of `SUFFIX`.
- The tokenizer of queries knows the forms of literals and comments that are listed in `plugins.md`. A form of another
  database that it does not know could leave words of a literal or a comment to be read, and one that stands where a
  table does would be stored.
- What is put into a text of Kotlin may hide a `/*`, a quote or a `$$`, so that a word of a comment or of a literal is
  read where a table stands. It can then only lead to a table that the code declares, and no name is stored for it.
- The name of a table or a schema of a query is stored as written, also one that is made for one customer or person
  (`orders_jane_doe`, a schema for each tenant).
- A secret written as the name of a table, a schema, a catalog or an entity (`@Table(name = "hunter2")`,
  `Table("hunter2")`) is a name, and is stored as one. So is one that an object hands to a class of the repository at the
  place where that class takes the name.
- A name that only code mentions is stored, where no settings file defines it: the owner's line names "a settings key"
  among what may be stored (a default of Claude's in `decisions.md`, which the owner may change).
- A part of a secret that is written as a setting is written is taken for a name and stored: the line after any setting
  whose value was broken over lines without the backslash, a pasted ini line, a key that holds a secret by design, a
  long stretch of letters with fewer than two digits. The cases are listed in `plugins.md`.
- In a YAML file the same holds of what YAML itself reads as a key: a line of a block of text that lost its
  indentation and reads `key: value`, after a line of the block that kept it or left of the key's column
  (`CANARY-k3y: CANARY` under `cert: |` and `  {`), the line after a value broken by hand
  (`password: Tr0ub` then `4dor: x` stores `4dor`), and a value on the next line that reads as a map (`password:` then
  `hunter2: x` stores `password.hunter2`). `testdata/yaml/corpus/remaining.yaml` holds them.
- Git's id of a whole file is stored, as for every file, for the current content and for every version in the history.
  It is a hash: somebody with the database who knows every other byte of a file can check a guessed password with it.
- The paths and ids of files that Aleph never reads, such as `.env` or `secrets.properties`, are in the history too.
- The files themselves are in the repository, and in `/scratch`, a tmpfs, while the parser runs.
- `ulimits: core: 0` does not stop a host whose `core_pattern` pipes dumps to a handler: the kernel passes the limit by
  for a pipe. On such a host a crash of the worker can leave its memory with that handler.

## Password storage

`server/apps/aleph-api/auth/password.blood` is the only code that hashes a password.

- A stored password is a PHC string, `$argon2id$v=19$m=65536,t=3,p=4$<salt>$<hash>`: 16 random bytes of salt and a
  32 byte hash, in unpadded base64.
- Verification takes the costs from the string, so a new cost leaves old hashes working. It refuses a malformed string
  and costs above m=65536, t=10, p=4, and compares the hash in constant time. Raise that ceiling in the same change as
  a cost that exceeds it.
- A new password has at least 10 characters and at most 1024 bytes of UTF-8, and is not `changeme-aleph`, which is
  public.

## Email addresses

`canonical_email` (`users/repository.blood`) is the one rule. Surrounding whitespace goes, Unicode whitespace included.
What is left must be printable ASCII without spaces, at most 254 characters, with exactly one `@` and something on both
sides. It is stored in lower case. ASCII only, because look-alike letters and composed or decomposed letters would give
one mailbox two accounts.

## Sessions

`apps/aleph-api/auth/sessions.blood`. Sign-in answers with a random 256-bit token, which the client sends as
`Authorization: Bearer`. The database holds only its SHA-256, so a copy of the `sessions` table signs nobody in. The
session id in the answer and in the audit trail is a name, not a credential.

A session ends:

- `SESSION_IDLE_SECONDS` (3600) after its last use. The last-seen time is written at most once a minute, so a session
  can end up to a minute earlier than that.
- `SESSION_MAX_SECONDS` (12 hours) after sign-in, however much it is used.
- at sign-out,
- when its account is deleted or the account's `auth_version` changes. A new password, email or role raises
  `auth_version`, and so does deleting, so that restoring a deleted account in the database does not revive its
  sessions.

Expired rows are deleted at the next sign-in. There is no cookie, so there is nothing for another site to send along.

### Where the browser keeps the token

The web app keeps the token, the session id, the user id and the roles in `localStorage` (`web/src/api/session.ts`). Any
script that runs on the app's origin can read them: an injected script could copy the token and use it from elsewhere
until the session ends, at most 12 hours after sign-in and after an hour unused. It could also act as the user directly,
change their language or, knowing it, their password, and as an administrator manage every account. What stands against
injection is that React escapes what it renders and that the `Content-Security-Policy` runs scripts from this origin
only and lets the page connect nowhere else. A token kept out of scripts' reach would need a cookie, and with it a
defence against other sites sending it along.

## Sign-in

- An unknown address, a wrong password and a deleted account get the same 401. Each costs one argon2 verification at
  production cost: with no account, against a stand-in string that nothing matches.
- Two requests get that 401 at once, without hashing and without being counted: a text that is not an address (see
  above) and a password over 1024 bytes. No account can have either, and both rules are public, so the quick answer
  tells nothing. An email of more than 254 characters as sent is a 400, the contract's `maxLength`.
- After `LOGIN_LOCKOUT_THRESHOLD` (5) failures in a row, an address is refused with 429 for
  `LOGIN_LOCKOUT_DURATION_SECONDS` (900), whether or not it has an account. A locked address costs no hashing. A
  success forgets the failures.
- Anyone who can reach the API can lock an account out by guessing wrong at its address. A web page on another site
  cannot (see "Requests refused before they are handled").

### The throttle fails closed

The counts are in memory, at most 10 000 addresses, in a map that resists chosen keys. A count is never dropped to make
room for another address: if it were, a flood of made-up addresses could keep a real one from ever reaching the
threshold. Counts untouched for a lockout window and ended lockouts are dropped. When the map is still full, every
address that is not in it is refused with 429, and `login.throttle_full` is recorded once per lockout window. A restart
forgets everything.

Every counted failure costs a verification, so at 130 ms each fewer than 7000 fit in 15 minutes, and with the default
limits the map does not fill. On much faster hardware or with a long `LOGIN_LOCKOUT_DURATION_SECONDS` it can, and then
nobody whose address is not tracked can sign in until entries run out.

### A flood of sign-ins

The API handles one request at a time, and a verification takes about 130 ms. So about seven sign-in attempts a second
fill it, and while somebody sends more than that, everyone else waits, signed-in users included. The throttle does not
prevent this: it counts per address, and a new address each time is never locked. What limits the damage is that only
a client on this machine or on Docker's default bridge can reach the API, and that a foreign page in a browser is
refused before anything is hashed. There is no limit per caller. Do not expose the API to a network you do not trust.

A signed-in user can do the same with reads: the largest graph, or the places between two large modules, takes seconds,
and nothing limits how often one user asks for those (`BACKLOG.md`). Queries are limited, below.

## The query budget

A query can be written to use all the time it is allowed, so each user has a limited time for `queryElements`
and `queryGraph`, together (`apps/aleph-api/queries/budget.blood`). `checkQuery` reads no database and is not limited.

- A user has up to 10 s, and 250 ms of it comes back each second: over a long run, a quarter of the API's time. It is
  one budget for an account, whatever its sessions.
- A request is let in while something is left. Before the first statement of its query it is charged 4 s, the whole time
  of a request, and afterwards it gets back what it did not use, measured on a monotonic clock from before the
  transaction to after it. So from a full budget one user can take about 17 s of the API at once: 13 s of requests that
  each give back the rest, and one more that uses the whole 4 s.
- A refusal by the query is given back like an answer: a revision that is not there costs its lookup, and a query that
  is too broad or too slow the time it took. So is a checked query that gets no SQL, a fault found before its statement
  runs.
- A request that is cancelled, or ends in a database error, keeps the whole charge, also where no statement ran.
- With nothing left the answer is 429, `urn:aleph:problem:query-budget-spent`, with the seconds to wait in
  `Retry-After`. No statement of the query has run by then.
- A request that is refused before it is charged costs nothing: no session, a bad id or parameter, a body that is no
  query, a query that does not check clean.
- The counts are in memory, one entry for each user with less than the full 10 s, so there are never more than there
  are accounts. A restart forgets them.

**What it leaves open.** It is for each account, so several accounts have several budgets, and it does not cover the
other reads. It bounds time only: the temporary files and the memory of the database have no limit (`BACKLOG.md`). A
cancelled statement can run on in the database for the rest of its own limit, at most 2 s. Who uses their time up is not
recorded.

**The words of a query** reach no log. A problem's `detail` holds none, and a query writes nothing to the audit trail.
They reach the database as bound values, and the stack's PostgreSQL is told to log no such value
(`log_parameter_max_length=0` and `log_parameter_max_length_on_error=0` in `docker-compose.yaml`), so a statement it
cancels is logged with its placeholders. The message of a finding repeats words of the query and is never logged.

## Accounts

- Only an administrator lists, creates, changes and deletes accounts. Everybody reads their own account and sets their
  own language and password.
- Nobody deletes their own account. The last active administrator cannot be demoted. An administrator may demote
  themself while another one remains.
- A demotion or deletion locks the rows of the active administrators first and checks there that the caller is still
  one of them, so two administrators cannot remove each other at the same moment.
- Changing your own password needs the current one, also for an administrator. An administrator sets another user's
  password without it. Either way every session of the account ends, and the `password_seeded` mark goes. The current
  password can be guessed by whoever holds a session: nothing throttles it, every miss is audited.

## Guards

Every route declares its `Access` in `routes.blood`, and `auth/guard.blood` enforces it before anything reads the body.
After the checks above come the route (404, 405), then the session (401), then the role (403), and only then decoding and validation (400) and the
action. A regular user with a bad id therefore gets 403, and an administrator 400. `auth/guard_tests.blood` checks the
order on every route in the table. `routes_tests.blood` pins the access of each operation, because `make check-routes`
cannot tell a signed-in route from an administrator's.

An unexpected database error is a 500 problem without detail. The log line has the request id, the operation and the
error's name.

The HTTP server refuses some requests itself, before the route and the guard, and answers them as `text/plain` rather
than a problem: a body over 1 MiB (413), a request head over 8 KiB or 32 header lines (431, or 414 when the target is
what does not fit) and a malformed request (400). Blood 0.0.28 has no way to change those answers,
only the limits. A file of the web build whose name starts with a dot is never served.

## The first administrator

The API does this after the migrations and before it listens (`apps/aleph-api/bootstrap.blood`):

1. In production, an active account marked `password_seeded` stops the start. Changing its password in development
   removes the mark.
2. With no active administrator, it creates `admin@aleph.local` from `ADMIN_INITIAL_PASSWORD`. Without the variable,
   development uses `changeme-aleph` and marks the account `password_seeded`; production does not start.
3. The variable's value must pass the password rule, so `changeme-aleph` is refused even in development. It must not
   begin or end with whitespace or contain a control character: a secret made with `echo` ends in a newline that nobody
   can type at sign-in. Make one with `printf %s` instead.
4. If an account that is not an administrator already has `admin@aleph.local`, the API does not start. It never promotes
   that account.

While there is an active administrator the variable is ignored: it never changes a password, and it can be removed after
the first start.

### When nobody can sign in

Another administrator can set a password in the application. When none can sign in, mark every active administrator
deleted in the database, set `ADMIN_INITIAL_PASSWORD` and restart the API:

```sql
UPDATE users SET marked_as_deleted = TRUE, auth_version = auth_version + 1
WHERE role = 'ADMIN' AND NOT marked_as_deleted;
```

All of them, because the API creates an administrator only when there is no active one. It creates a new account at
`admin@aleph.local`, and the old sessions stay dead. A lockout needs none of this: it ends by itself, or with a restart.

## Audit trail

Docker keeps 30 MB of log for each container, so a flood of failed requests from this machine or from another container
can push older events out. Copy the log elsewhere if it has to last.

`Audit.record(event, fields)`. The `AuditLog` layer writes one line per event to standard error:

```
level=info audit=bootstrap.admin_created user_id="1" email="admin@aleph.local" seeded="true"
```

Every value is quoted. Quotes, backslashes, control characters, bidirectional controls, line separators and invisible
characters are written as `\uXXXX`, one above U+FFFF as its surrogate pair, because some values come from callers who
are not signed in. Never record a password, a hash, a token or a database URL.

| Event | Fields | When |
|---|---|---|
| `bootstrap.admin_created` | `user_id`, `email`, `seeded` | The API created an administrator at startup |
| `login.success` | `user_id`, `email`, `session_id` | A sign-in worked |
| `login.failure` | `email`, `reason` (`unknown_email`, `wrong_password`, `bad_email`, `long_password`) | A sign-in was refused. `bad_email` has no `email` |
| `login.lockout` | `email` | That failure locked the address |
| `login.rejected_locked` | `email` | A sign-in for a locked address |
| `login.throttle_full` | none | The throttle is full and refuses new addresses. Once per lockout window |
| `logout` | `user_id`, `session_id` | A sign-out |
| `session.rejected` | `reason` (`unknown_token`, `expired`, `idle`, `account_deleted`, `account_changed`), and `user_id`, `session_id` when the session exists | A token that signs nobody in |
| `access.denied` | `user_id`, `operation` | A signed-in caller without the right to it |
| `request.refused` | `reason` (`host`, `cross_site`, `media_type`), `count`, and on the first `host` or `media_type` | A request refused before routing. At most one a minute for each reason |
| `user.created` | `by_user_id`, `user_id`, `email`, `roles`, `language` | An administrator created an account |
| `user.updated` | `by_user_id`, `user_id`, and `name_from`, `name_to`, `email_from`, `email_to` for what changed | A name or email changed |
| `user.roles_changed` | `by_user_id`, `user_id`, `roles_from`, `roles_to` | A role changed |
| `user.deleted` | `by_user_id`, `user_id` | An account was deleted |
| `user.delete_denied` | `by_user_id`, `user_id`, `reason` (`own_account`) | An administrator tried to delete their own account |
| `user.update_denied` | `by_user_id`, `user_id`, `reason` (`last_administrator`) | The last administrator was to be demoted |
| `user.language_changed` | `by_user_id`, `user_id`, `from`, `to` | A language changed |
| `password.changed` | `by_user_id`, `user_id`, `self` | A password was set |
| `password.change_denied` | `by_user_id`, `user_id`, `reason` (`wrong_current_password`, `account_changed`) | A change of your own password was refused |
| `repository.created` | `by_user_id`, `repository_id`, `name`, `location`, `job_id` | An administrator registered a repository, which queued its first index job |
| `repository.renamed` | `by_user_id`, `repository_id`, `name_from`, `name_to` | A repository got another name |
| `repository.source_control_changed` | `by_user_id`, `repository_id`, `choice_from`, `choice_to`, and `url_from`, `host_from`, `url_to`, `host_to` where the choice before or after is `SET` | Where a repository's source is shown was set to something else. Setting what is there writes nothing. What an index detects is not recorded |
| `repository.deleted` | `by_user_id`, `repository_id`, and `cancelled_job_id` when an index job was open | A repository was removed |
| `index_job.requested` | `by_user_id`, `repository_id`, `job_id` | An administrator queued an index job. A request answered with the open job writes nothing |
| `index_job.cancel_requested` | `by_user_id`, `repository_id`, `job_id`, `status` (`CANCELLED`, `RUNNING`) | An administrator cancelled a waiting job, or asked a running one to stop. Asking again writes nothing |
