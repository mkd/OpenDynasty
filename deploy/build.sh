#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-only
set -eu
cd "$(dirname "$0")/.."
commit=$(git rev-parse --verify HEAD)
image="opendynasty:${OD_TAG:-local}"
printf 'Building %s from %s\n' "$image" "$commit"
# Validate the actual committed archive before Docker starts pulling layers.
context=$(mktemp)
trap 'rm -f "$context"' EXIT
git archive --format=tar --output="$context" "$commit" -- \
  .dockerignore .gitignore .gitattributes Dockerfile compose.yaml deploy LICENSE.md LICENSES \
  README.md docs package.json package-lock.json playwright.config.ts tsconfig.json \
  vite.config.ts index.html atlas.html study.html public/concepts public/art server src tests drizzle
tar -tf "$context" \
  public/art/cities.webp public/art/company.webp public/art/expedition.webp \
  public/art/fauna.webp public/art/fleet.webp public/art/frontier.webp \
  public/art/machines.webp public/art/nature.webp public/art/resources.webp \
  public/art/stable.webp public/art/trees.webp public/art/units.webp >/dev/null
docker build --pull --tag "$image" --label "org.opencontainers.image.revision=$commit" - < "$context"
