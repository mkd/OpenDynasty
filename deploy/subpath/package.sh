#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Run from a clean Git checkout with the dependencies installed.
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ $# != 4 ]]; then
  echo "Usage: $0 user@host domain caddy_network output_directory" >&2
  exit 2
fi
[[ -z $(git status --porcelain) ]] || { echo "Use a clean checkout." >&2; exit 1; }
rev=$(git rev-parse --verify HEAD)
npm test
npm run build
git archive --format=zip --prefix=OpenDynasty/ --output=dist/source.zip "$rev"
mkdir -p "$4"
out=$(cd "$4" && pwd)
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
# Untracked files, Git history, credentials and game data stay off the server.
git archive "$rev" Dockerfile package.json src server | tar -xf - -C "$stage"
cp -R dist "$stage/"
cp deploy/subpath/{compose.yaml,install.py} "$stage/"
printf '%s\n' "$rev" > "$stage/REVISION"
export COPYFILE_DISABLE=1
tar -czf "$out/OpenDynasty.tar.gz" -C "$stage" .
cp deploy/subpath/Deploy-OpenDynasty.command "$out/"
cd "$out"
printf '%s %s %s %s\n' "$1" "$2" "$3" "$(shasum -a 256 OpenDynasty.tar.gz | cut -d' ' -f1)" > deployment.txt
echo "Deployment ready in $out"
