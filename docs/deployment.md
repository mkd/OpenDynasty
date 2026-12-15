# Deploying one OpenDynasty server

Use a single Linux host with Docker Engine, Docker Compose, Git and tar. One Node process owns the game simulation, human seats, bots and SQLite database. Caddy is optional. For direct Node installation and account settings see [hosting](hosting.md).

## Local installation

Run these commands from a checked-out release. Building requires network access to the container, Debian and npm registries.

```sh
export OD_TAG=$(git rev-parse --short HEAD)
sh deploy/build.sh
docker compose config --quiet
docker compose up -d --wait
curl --fail http://127.0.0.1:8080/api/session
```

Open [the game](http://127.0.0.1:8080/) on the server. Use this exact address for the browser origin. Docker publishes only the loopback address. The game listens on all interfaces inside its container so Docker can forward the connection. Registration and guests are enabled in this configuration.

To verify multiplayer, open a second browser profile. Create a room in the first profile, join its code in the second and select a different civilization. Start the game, found cities and end both turns. Restart with `docker compose restart game`. Confirm that both players can resume the same year with their own map visibility.

## HTTPS for invited players

Point a hostname at the host, reserve TCP ports 80 and 443 for Caddy and allow certificate issuance. Use a lowercase hostname without a scheme, port or path. The HTTPS configuration removes the application's host port and proxies the whole origin to the game. It closes both guest entry and new registration by default. Existing accounts can sign in. Restrict access to your invited group while registration is open.

Keep the same image tag and Compose configuration for subsequent operations. From the project root, substitute your own hostname.

```sh
export OD_DOMAIN=play.example.org
export COMPOSE_FILE=compose.yaml:deploy/https.yaml
export OD_GUEST=0
export OD_SIGNUP=1
docker compose config --quiet
docker compose up -d --wait
curl --fail "https://$OD_DOMAIN/api/session"
```

After everyone has registered, close registration and apply the change.

```sh
export OD_SIGNUP=0
docker compose up -d --wait
```

Persist these deployment variables in the host's service environment outside the source tree. The game requires the exact HTTPS origin the proxy serves. Caddy stores certificate data in a separate volume. The configuration targets a small group. Review access controls, request limits, capacity and backups before wider publication.

## Data, backup and recovery

The nonroot game process writes to the named `world` volume mounted at `/var/lib/opendynasty`. Rebuilding the image leaves this volume intact. Avoid `docker compose down -v` as it removes the volumes. Protect backups like live account data. Guests have no login credentials, so players should register before relying on long-term recovery.

Stop the game for a consistent SQLite copy. Save the image tag, commit and deployment settings alongside the backup outside the project. In a private directory on the host, keep each backup under a unique filename.

```sh
umask 077
backup="$HOME/opendynasty-$(date -u +%Y%m%dT%H%M%SZ).tar"
docker compose stop game
docker compose run --rm --no-deps -T --entrypoint tar game \
  -C /var/lib/opendynasty -cf - . > "$backup"
docker compose start game
tar -tf "$backup"
```

Record whether the archive command succeeded and check that the database appears in the listing. Copy backups off the host securely. Before an upgrade, rehearse a restore in a fresh Compose project on a separate test host using the matching image. The following example restores only into a new volume and removes old sessions from that copy. Users must sign in again.

```sh
export COMPOSE_FILE=compose.yaml
export COMPOSE_PROJECT_NAME=opendynasty-restore
docker compose run --rm --no-deps -T --entrypoint tar game \
  -C /var/lib/opendynasty --no-same-owner -xf - < "$backup"
docker compose run --rm --no-deps -T --entrypoint node game -e \
  "new (require('node:sqlite').DatabaseSync)('/var/lib/opendynasty/campaigns.sqlite',{readOnly:false}).exec('DELETE FROM sessions')"
docker compose up -d --wait
```

Verify a saved match and play a turn. Upgrade this test copy first. To roll back, restore the previous backup with its matching image. Changes made after the backup will be lost.

## Source and release checks

The build script archives the selected paths from Git HEAD and checks that every required artwork sheet is present in the tar before starting Docker. Commit the public release files before building. Uncommitted files stay out of the build context. The [allowlist](../.dockerignore) limits what the image copies. Extend both it and [the build script](../deploy/build.sh) when adding new kinds of source files. Follow [release preparation](../LICENSES/README.md) for license texts. The build stage packages the exact source inputs, runs unit tests and compiles the browser client. The runtime image has no npm dependency tree.

Download `/source.zip` from the running game. Verify the archive contains both client and server code, artwork, notices, build scripts and deployment files. To rebuild from an unmodified source ZIP without a Git repository, unpack it into an empty directory, enter its OpenDynasty folder and run `docker build --pull --tag "opendynasty:${OD_TAG:-local}" .` in place of the Git build script. Do this only in a clean extract. Everything copied into the build is published in the source ZIP.

## Installing alongside a running Docker Caddy

The [subpath installer](../deploy/subpath/) adds only the game under
`/opendynasty/` to an existing HTTPS site. It expects a container named
`caddy`, a host bind mount at `/etc/caddy/Caddyfile` or its parent, a single
dedicated domain block, and an existing user-defined Docker network shared
with the proxy. The game has no published host ports. Guests and account
registration are enabled. All applications on this origin must be trusted.

The target needs Python 3 with SQLite 3.37 or newer, GNU coreutils, curl, Docker with Compose v2 and a working Caddy
admin endpoint inside the container. Run the package script from a clean Git
checkout on a Mac after `npm ci`. Substitute the SSH destination, domain and
network. If Caddy has exactly one custom network, `auto` selects it.

```sh
python3 -B -m unittest discover -s deploy/subpath
bash deploy/subpath/package.sh root@my-server example.org web /tmp/OpenDynasty-release
bash /tmp/OpenDynasty-release/Deploy-OpenDynasty.command
```

The launcher checks the release hash on both computers, verifies the SSH
host key and sends the prebuilt archive on SSH standard input. Keep its three
files together. Before connecting, the Mac shows the verified archive size in
MiB and exact bytes. During the transfer the server reports received MiB,
total MiB and percent complete on one updating terminal line. The launcher
keeps one line per update in `deployment.log`. At 100% the upload has
finished. The server still checks the SHA-256 digest before unpacking. The
ten-minute limit applies only to the transfer.
If the transfer times out, check connectivity and rerun the launcher. An
incomplete archive cannot pass the digest check or start the installer.
The server stores releases under `/opt/opendynasty/releases`, with a
`current` symlink and a separate `backups` directory for private Caddyfile
snapshots. On upgrades the previous container also produces a consistent
SQLite snapshot. The installer stores it as
`/opt/opendynasty/backups/<release>.campaigns.sqlite`, checks its integrity
and confirms the players table exists before switching containers. A backup
failure halts the upgrade. The launcher checks the game container's health before reloading
Caddy. It checks the homepage, redirect, browser bundle, API and source link.
A failed check restores the old configuration and previous game service.
A failed first install preserves the world volume. The final public check
runs from the Mac. It does not roll back a working server if the Mac loses
connectivity.

Run `docker compose` from `/opt/opendynasty/current` for operations. The
database resides in `opendynasty-subpath_world`. Keep regular off-server backups
and monitor free space. Retain the previous snapshot when rolling back across
a map change. The service rollback does not replace live data. New orders
can upgrade individual games to a format older builds cannot read. Restoring
a database snapshot would discard subsequent orders, so review that choice
with players first. Avoid deleting the volume when stopping containers.
