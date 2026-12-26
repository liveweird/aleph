#!/bin/sh
# Builds the runtime image for this machine's architecture and scans its OS packages. A fixable
# HIGH or CRITICAL vulnerability fails the check; the answer is a newer base image, never an ignore
# file. Dependabot does not read the image below, so update it by hand.
set -eu
cd "$(dirname "$0")/.."
TRIVY='ghcr.io/aquasecurity/trivy:0.74.0@sha256:62b1e65e8869bc4b4c6aa4fa2b21595256c7c2f6018a9d9ad61caf87187c1969'
out="$PWD/build/image-check"
mkdir -p "$out/cache"
trap 'rm -f "$out/image.tar"' EXIT

docker build --target runtime -t aleph-image-check .
docker save aleph-image-check -o "$out/image.tar"
docker run --rm --user "$(id -u)" --network bridge -v "$out:/out" "$TRIVY" image --input /out/image.tar \
    --scanners vuln --pkg-types os --ignore-unfixed --severity HIGH,CRITICAL --exit-code 1 \
    --cache-dir /out/cache --no-progress --format json --output /out/report.json && status=0 || status=$?
[ -f "$out/report.json" ] || { echo 'the scan wrote no report' >&2; exit 1; }
docker run --rm --user "$(id -u)" --network bridge -v "$out:/out" "$TRIVY" convert --format table /out/report.json
# A scan that found no operating system would pass for the wrong reason.
grep -q '"Class": "os-pkgs"' "$out/report.json" || { echo 'the scan did not find the OS packages' >&2; exit 1; }
exit "$status"
