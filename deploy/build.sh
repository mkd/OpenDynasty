#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-only
set -eu
cd "$(dirname "$0")/.."
commit=$(git rev-parse --verify HEAD)
image="opendynasty:${OD_TAG:-local}"
printf 'Building %s from %s\n' "$image" "$commit"
# Pass the committed tree directly, never the developer's working directory.
git archive --format=tar "$commit" -- \
  .dockerignore .gitignore Dockerfile compose.yaml deploy LICENSE.md LICENSES \
  README.md docs package.json package-lock.json playwright.config.ts tsconfig.json \
  vite.config.ts index.html atlas.html study.html public/concepts server src tests drizzle |
  docker build --pull --tag "$image" --label "org.opencontainers.image.revision=$commit" -
