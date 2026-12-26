# syntax=docker/dockerfile:1

# ── toolchain: the Blood compiler. It exists only in containers, never on the host ──────────────
# Used by docker-compose.tools.yaml for every gate. The version is also pinned in
# server/workspace.blood; change both together (.claude/docs/blood.md "Upgrading").
FROM ubuntu:24.04@sha256:541f4bc68ba6724c7bbf055e3f8e9fd1be134f690a5521a22e7904249ed82f09 AS toolchain
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates clang-18 curl git lld-18 llvm-18 \
    && ln -s /usr/bin/clang-18 /usr/local/bin/clang \
    && rm -rf /var/lib/apt/lists/*
# The container user takes the host user's uid, so files written to bind mounts belong to them.
# The base image's own `ubuntu` user holds uid 1000, the usual uid on Linux, so it goes first.
ARG DEV_UID=1000
RUN userdel --remove ubuntu 2>/dev/null; useradd --create-home --uid "$DEV_UID" dev \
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
RUN --mount=type=cache,target=/cache/blood,uid=1000 \
    blood pkg fetch && blood check && blood build --release aleph_api.main -o /work/build/aleph-api \
    && blood build --release aleph_worker.main -o /work/build/aleph-worker

# ── runtime ────────────────────────────────────────────────────────────────────────────────────
FROM ubuntu:24.04@sha256:541f4bc68ba6724c7bbf055e3f8e9fd1be134f690a5521a22e7904249ed82f09 AS runtime
# The upgrade brings in security fixes that are newer than the pinned base image.
RUN apt-get update \
    && apt-get upgrade -y \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --no-create-home aleph
COPY --from=server-build /work/build/aleph-api /work/build/aleph-worker /usr/local/bin/
COPY --from=web-build /web/dist /app/web
ENV WEB_STATIC_DIR=/app/web
USER 10001
EXPOSE 8098
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=5 \
    CMD curl -fsS "http://127.0.0.1:${ALEPH_HTTP_PORT:-8098}/readyz" || exit 1
CMD ["aleph-api"]
