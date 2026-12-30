# syntax=docker/dockerfile:1

# ── toolchain: the Blood compiler. It exists only in containers, never on the host ──────────────
# Used by docker-compose.tools.yaml for every gate. The version is also pinned in
# server/workspace.blood; change both together (.claude/docs/blood.md "Upgrading").
# Debian 13, as the runtime image: a program may ask for whatever the C library it is linked with has, so
# one built on a newer library may not start on an older one.
FROM debian:13-slim@sha256:faa19aad47c2bab02ff384beff2e98af8a452d6a089015a639b502e123d48979 AS toolchain
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates clang-18 curl git lld-18 llvm-18 \
    && ln -s /usr/bin/clang-18 /usr/local/bin/clang \
    && rm -rf /var/lib/apt/lists/*
# The container user takes the host user's uid, so files written to bind mounts belong to them.
ARG DEV_UID=1000
RUN useradd --create-home --uid "$DEV_UID" dev \
    && install -d -o dev /cache /work /work/build
USER dev
COPY --chown=dev docker/blood/install.sh /home/dev/install.sh
# The installer checks the archive's SHA-256 before it extracts anything.
RUN sh /home/dev/install.sh --version 0.0.23
# The compiler cache must sit on a volume: in an image layer its renames fail with errno 18.
ENV PATH=/home/dev/.blood/bin:$PATH \
    BLOOD_CC=/usr/bin/clang-18 \
    BLOOD_CACHE_DIR=/cache/blood
WORKDIR /work/server

# ── web-build ──────────────────────────────────────────────────────────────────────────────────
FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS web-build
ENV SCARF_ANALYTICS=false
WORKDIR /web
COPY web/package.json web/package-lock.json web/.npmrc ./
RUN npm ci --legacy-peer-deps
COPY web ./
# The version stamp in the footer. The Makefile fills both in.
ARG GIT_SHA=
ARG GIT_COMMIT_TIME=
RUN GIT_SHA="$GIT_SHA" GIT_COMMIT_TIME="$GIT_COMMIT_TIME" npm run build

# ── server-build ───────────────────────────────────────────────────────────────────────────────
FROM toolchain AS server-build
COPY --chown=dev server /work/server
RUN --mount=type=cache,target=/cache/blood,uid=1000,sharing=locked \
    blood pkg fetch && blood check && blood build --release aleph_api.main -o /work/build/aleph-api \
    && blood build --release aleph_worker.main -o /work/build/aleph-worker

# ── parser-build: parse-java, parse-kotlin, parse-typescript, parse-tsx and parse-yaml around ───────
# tree-sitter, and parse-properties, which is our own C alone.
# The pinned sources are fetched here and every file used is checked against its SHA-256
# (tools/aleph-syntax/sources.pins). The layers are ordered so that a change to our own C neither
# fetches again nor compiles the grammar again.
FROM toolchain AS parser-build
USER root
RUN install -d -o dev /opt/aleph-syntax
USER dev
WORKDIR /opt/aleph-syntax
COPY --chown=dev tools/aleph-syntax/fetch.sh tools/aleph-syntax/sources.pins tools/aleph-syntax/sources.sha256 ./
RUN sh fetch.sh /opt/aleph-syntax/sources
COPY --chown=dev tools/aleph-syntax/build.sh ./
RUN sh build.sh vendor release sources out
COPY --chown=dev tools/aleph-syntax/VERSION tools/aleph-syntax/*.c tools/aleph-syntax/*.h ./
RUN sh build.sh tool release sources out

# ── parser-test: the same program under AddressSanitizer and UBSan, and its tests ──────────────
# Built only by `make test-parser`.
FROM parser-build AS parser-test
USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends libclang-rt-18-dev \
    && rm -rf /var/lib/apt/lists/*
USER dev
RUN sh build.sh vendor sanitize sources asan && sh build.sh tool sanitize sources asan
COPY --chown=dev tools/aleph-syntax/tests tests
RUN sh tests/build.sh sources
CMD ["sh", "-c", "for language in java kotlin typescript tsx properties yaml; do sh tests/run.sh $language || exit 1; done"]

# ── runtime-base: a C library, CA certificates and time zones. No shell and no package manager ──
# The parser needs the C.UTF-8 locale, which this image leaves out. It comes from the toolchain, so that
# the parser that ships calls the same characters letters as the one the tests ran.
FROM gcr.io/distroless/base-nossl-debian13:latest@sha256:aab9cf53da97798026be648b5437aedac7ea65ef03cdc43b2a5f362e07f4f603 AS runtime-base
COPY --from=toolchain /usr/lib/locale/C.utf8 /usr/lib/locale/C.utf8

# ── runtime-check: the programs, tried on the files they will ship with ─────────────────────────
# The runtime image has no shell, so its files are entered from here. The programs are copied on from
# this stage, so no image is built without the checks.
FROM toolchain AS runtime-check
USER root
COPY --from=runtime-base / /runtime
COPY --from=server-build --chown=root:root /work/build/aleph-api /work/build/aleph-worker /runtime/usr/local/bin/
COPY --from=parser-build --chown=root:root /opt/aleph-syntax/out/parse-* /runtime/usr/local/bin/
COPY --from=parser-build --chown=root:root /opt/aleph-syntax/out/licenses /runtime/usr/share/licenses/aleph-syntax/
# Both programs start on this C library, and the health command fails while nothing answers.
RUN set -e; chroot /runtime /usr/local/bin/aleph-api routes > /dev/null; \
    said() { echo "$1" | grep -qF "$2" || { echo "expected: $2, but: $1" >&2; exit 1; }; }; \
    if health=$(chroot /runtime /usr/local/bin/aleph-api health 2>&1); then echo 'healthy without an API' >&2; exit 1; fi; \
    said "$health" 'check=health ready=false'; \
    if worker=$(chroot /runtime /usr/local/bin/aleph-worker 2>&1); then echo 'a worker without a database' >&2; exit 1; fi; \
    said "$worker" 'DATABASE_URL must be'
# The sandbox lists the system calls the image's C library makes: a parse here, of any text, fails
# the build when an update of the library makes another. Not when cross-building: an emulator cannot
# install the filter.
ARG BUILDPLATFORM TARGETPLATFORM
RUN [ "$BUILDPLATFORM" != "$TARGETPLATFORM" ] || for language in java kotlin typescript tsx properties yaml; do \
    chroot /runtime /usr/local/bin/parse-$language --file /usr/share/licenses/aleph-syntax/tree-sitter-unicode.txt \
        > /dev/null || exit 1; done
# Unicode versions disagree on whether U+088F is a letter, so the same tree on both sides says that the
# parser that ships reads the locale it was tested with.
RUN [ "$BUILDPLATFORM" != "$TARGETPLATFORM" ] || { \
    printf 'val s = "$\340\242\217"\n' > /runtime/letter.kt; \
    /runtime/usr/local/bin/parse-kotlin --file /runtime/letter.kt > /tmp/tested; \
    chroot /runtime /usr/local/bin/parse-kotlin --file /letter.kt > /tmp/ships; \
    [ -s /tmp/tested ] && cmp /tmp/tested /tmp/ships; }
# Running out of memory is a way out of its own through the library, and must end by SIGABRT (134), not
# by a call the sandbox refuses. The same file with the usual memory must be parsed to its end: a library
# may make a call only once its heap has grown.
RUN [ "$BUILDPLATFORM" != "$TARGETPLATFORM" ] || { \
    awk 'BEGIN { for (i = 0; i < 20000; i++) printf "fun f%d(a: Int) = a + %d\n", i, i }' > /runtime/much.kt; \
    for mebibytes in 1 8; do \
        code=0; \
        chroot /runtime /usr/local/bin/parse-kotlin --file /much.kt --max-memory $((mebibytes * 1048576)) > /dev/null || code=$?; \
        [ "$code" = 134 ] || { echo "out of memory with $mebibytes MiB: exit $code" >&2; exit 1; }; \
    done; \
    code=0; \
    chroot /runtime /usr/local/bin/parse-kotlin --file /much.kt > /tmp/much.out || code=$?; \
    { [ "$code" = 0 ] && awk -F'\t' '$1 == "E" && $3 == "ok" { whole = 1 } END { exit !whole }' /tmp/much.out; } \
        || { echo "a large file: exit $code, or not parsed to its end" >&2; exit 1; }; }

# ── runtime ────────────────────────────────────────────────────────────────────────────────────
FROM runtime-base AS runtime
COPY --from=runtime-check /runtime/usr/local/bin /usr/local/bin/
COPY --from=runtime-check /runtime/usr/share/licenses/aleph-syntax /usr/share/licenses/aleph-syntax/
COPY THIRD-PARTY-NOTICES.md /usr/share/licenses/aleph-syntax/
COPY --from=web-build /web/dist /app/web
ENV WEB_STATIC_DIR=/app/web
USER 10001
EXPOSE 8098
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=5 \
    CMD ["aleph-api", "health"]
CMD ["aleph-api"]
