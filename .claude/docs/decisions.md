# Decisions

Newest first. Each entry says what was decided, why, and who decided: the **owner** of the project, or **Claude**, in
which case the owner may still change it. A reversed decision stays, marked as replaced.

| Date | Decision | Why | By |
|---|---|---|---|
| 2026-12-27 | Aleph first helps people comprehend and measure a codebase. Rules and conventions that it checks come much later. | The owner's order of goals. Rules also need trustworthy facts to check against. | Owner |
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
