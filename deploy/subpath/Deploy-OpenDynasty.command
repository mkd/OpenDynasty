#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
set -euo pipefail
cd "$(dirname "$0")"
umask 077
read -r remote domain network digest < deployment.txt
[[ $remote =~ ^[a-zA-Z0-9._][a-zA-Z0-9._-]*@[a-zA-Z0-9._-]+$ && $domain =~ ^[a-z0-9.-]+$ && $network =~ ^[a-zA-Z0-9_.-]+$ && $digest =~ ^[a-f0-9]{64}$ ]] || exit 1
archive=OpenDynasty.tar.gz
printf '%s  %s\n' "$digest" "$archive" | shasum -a 256 -c -
bytes=$(wc -c < "$archive" | tr -d '[:space:]')
[[ $bytes =~ ^[1-9][0-9]*$ ]] || { echo "Empty archive." >&2; exit 1; }
size=$(LC_ALL=C awk -v n="$bytes" 'BEGIN {printf "%.2f", n / 1048576}')
printf 'Verified archive size: %s MiB (%s bytes)\n' "$size" "$bytes" | tee deployment.log
echo "Installing OpenDynasty on $remote for https://$domain/opendynasty/"

# Send the receiver as a single-quoted command argument. SSH stdin is the archive.
receiver=$(cat <<'PY'
import sys
import time

total = int(sys.argv[1])
received = 0

def report(percent):
    print(f"Upload {received/1048576:.2f} / {total/1048576:.2f} MiB ({percent}%)",
          file=sys.stderr, flush=True)

report(0)
last = 0
updated = time.monotonic()
with open("release.tgz", "xb") as archive:
    while True:
        chunk = sys.stdin.buffer.read1(min(65536, total - received + 1))
        if not chunk:
            break
        received += len(chunk)
        if received > total:
            sys.exit(f"Upload too large. Expected {total} bytes.")
        archive.write(chunk)
        percent = received * 100 // total
        now = time.monotonic()
        if last < percent < 100 and (percent >= last + 5 or now - updated >= 0.5):
            report(percent)
            last, updated = percent, now
if received != total:
    sys.exit(f"Upload incomplete. Received {received} of {total} bytes.")
report(100)
PY
)

# tee keeps newline-delimited records. Redraw only the live terminal line.
display() {
  local line progress=0
  while IFS= read -r line || [[ -n $line ]]; do
    if [[ -t 1 && $line == "Upload "*"%)" ]]; then
      printf '\r%-55s' "$line"
      progress=1
    else
      if (( progress )); then printf '\n'; progress=0; fi
      printf '%s\n' "$line"
    fi
  done
  if (( progress )); then printf '\n'; fi
}

ssh -T -o StrictHostKeyChecking=yes -o ConnectTimeout=15 \
  -o ServerAliveInterval=15 -o ServerAliveCountMax=3 "$remote" "
  set -eu
  umask 077
  mkdir -p /opt/opendynasty/releases
  cd /opt/opendynasty/releases
  stage=\$(mktemp -d release.XXXXXXXX)
  cd \"\$stage\"
  echo 'Connected. Receiving the release archive (10 minute transfer limit).'
  trap 'rm -f release.tgz' EXIT
  timeout 600 python3 -u -c '$receiver' '$bytes'
  echo 'Verifying the uploaded archive.'
  echo '$digest  release.tgz' | sha256sum -c -
  tar -xzf release.tgz
  rm release.tgz
  trap - EXIT
  echo 'Archive verified. Checking Caddy and Docker.'
  python3 -u install.py '$domain' '$network'
" < "$archive" 2>&1 | tee -a deployment.log | display
echo "Checking the public URL from this Mac"
curl -fsSL --max-time 25 --proto-redir '=https' "http://$domain/opendynasty" | grep -F '<title>OpenDynasty'
curl -fsS --max-time 25 "https://$domain/opendynasty/api/session" | grep -F '"user":null'
echo "OpenDynasty is live at https://$domain/opendynasty/"
