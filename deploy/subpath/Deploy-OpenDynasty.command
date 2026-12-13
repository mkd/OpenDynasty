#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
set -euo pipefail
cd "$(dirname "$0")"
umask 077
read -r remote domain network digest < deployment.txt
[[ $remote =~ ^[a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+$ && $domain =~ ^[a-z0-9.-]+$ && $network =~ ^[a-zA-Z0-9_.-]+$ && $digest =~ ^[a-f0-9]{64}$ ]] || exit 1
archive=OpenDynasty.tar.gz
printf '%s  %s\n' "$digest" "$archive" | shasum -a 256 -c -
echo "Installing OpenDynasty on $remote for https://$domain/opendynasty/"
# The server receives only this release. SSH authentication stays in Terminal.
ssh -o StrictHostKeyChecking=yes -o ConnectTimeout=15 "$remote" "
  set -eu
  umask 077
  mkdir -p /opt/opendynasty/releases
  cd /opt/opendynasty/releases
  stage=\$(mktemp -d release.XXXXXXXX)
  cd \"\$stage\"
  cat > release.tgz
  echo '$digest  release.tgz' | sha256sum -c -
  tar -xzf release.tgz
  rm release.tgz
  python3 install.py '$domain' '$network'
" 2>&1 | tee deployment.log
echo "Checking the public URL from this Mac"
curl -fsSL --max-time 25 --proto-redir '=https' "http://$domain/opendynasty" | grep -F '<title>OpenDynasty'
curl -fsS --max-time 25 "https://$domain/opendynasty/api/session" | grep -F '"user":null'
echo "OpenDynasty is live at https://$domain/opendynasty/"
