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
