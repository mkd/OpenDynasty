# SPDX-License-Identifier: AGPL-3.0-only
"""Install an OpenDynasty release alongside an existing Docker Caddy site."""
import fcntl
from contextlib import closing
import json
import os
from pathlib import Path
import re
import sqlite3
import subprocess
import sys
from tempfile import NamedTemporaryFile

ROOT = Path('/opt/opendynasty')
CADDY = '/etc/caddy/Caddyfile'
PROJECT = 'opendynasty-subpath'

# Run in the previous game's container. SQLite includes committed WAL records
# in the snapshot. Only the database bytes may go to standard output.
SNAPSHOT = """
import { mkdtempSync, createReadStream, rmSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { pipeline } from 'node:stream/promises'

const root = process.env.OD_DATA_DIR || '/var/lib/opendynasty'
const temp = mkdtempSync(join(root, '.upgrade-'))
const snapshot = join(temp, 'snapshot.sqlite')
try {
  const db = new DatabaseSync(join(root, 'campaigns.sqlite'), { readOnly: true, timeout: 5000 })
  try {
    db.prepare('VACUUM INTO ?').run(snapshot)
  } finally {
    db.close()
  }
  await pipeline(createReadStream(snapshot), process.stdout)
} finally {
  rmSync(temp, { recursive: true, force: true })
}
"""


def check(ok, message):
    if not ok:
        raise RuntimeError(message)


def output(*args):
    return subprocess.check_output(args, timeout=30)


def inspect(container, field):
    return json.loads(output('docker', 'inspect', '-f', '{{json .' + field + '}}', container))


def mounted_file(mounts):
    # A single-file bind must keep its inode. Do not edit Docker volume internals.
    path = Path(CADDY)
    for m in sorted(mounts, key=lambda x: -len(x['Destination'])):
        dest = Path(m['Destination'])
        if dest == path or dest in path.parents:
            check(m['Type'] == 'bind', 'Caddyfile needs a host bind mount.')
            file = Path(m['Source']) / path.relative_to(dest)
            check(file.is_file() and not file.is_symlink(), 'Check the Caddyfile bind mount.')
            return file
    raise RuntimeError('No matching Caddyfile bind mount.')


def insert_route(text, domain):
    block = ('\t# OpenDynasty web game\n'
             '\tredir /opendynasty /opendynasty/ 308\n'
             '\thandle_path /opendynasty/* {\n'
             '\t\treverse_proxy opendynasty-web:8080\n'
             '\t}\n')
    pattern = r'(?m)^[ \t]*(?:https://)?' + re.escape(domain) + r'[ \t]*\{[ \t]*(?:#[^\n]*)?\n'
    matches = list(re.finditer(pattern, text))
    check(len(matches) == 1, 'Expected one dedicated HTTPS block for ' + domain + '.')
    start = matches[0].end()
    if text.startswith(block, start):
        return text
    check('/opendynasty' not in text, 'An existing OpenDynasty route needs review.')
    return text[:start] + block + text[start:]


def write_config(path, data):
    with path.open('r+b') as stream:
        stream.write(data)
        stream.truncate()
        stream.flush()
        os.fsync(stream.fileno())
    check(output('docker', 'exec', 'caddy', 'cat', CADDY) == data,
          'The running Caddy container did not see the host edit.')


def proxy(action):
    subprocess.run(['docker', 'exec', 'caddy', 'caddy', action,
                    '--config', CADDY, '--adapter', 'caddyfile'], check=True, timeout=45)


def compose(directory, *args, **options):
    subprocess.run(['docker', 'compose', '-p', PROJECT, '--env-file', '.env',
                    '-f', 'compose.yaml', *args], cwd=directory, check=True, **options)


def backup_database(previous, destination):
    print('Saving and checking the live game database before upgrade.', flush=True)
    with NamedTemporaryFile(dir=destination.parent, prefix='.snapshot-') as tmp:
        compose(previous, 'exec', '-T', 'game', 'node', '--input-type=module', '-e', SNAPSHOT,
                stdin=subprocess.DEVNULL, stdout=tmp, timeout=180)
        tmp.flush()
        os.fsync(tmp.fileno())
        # A zero-byte file can pass quick_check as an empty SQLite database.
        uri = Path(tmp.name).as_uri() + '?mode=ro&immutable=1'
        with closing(sqlite3.connect(uri, uri=True)) as db:
            check(db.execute('PRAGMA quick_check').fetchone() == ('ok',),
                  'The game database backup failed its integrity check.')
            check(db.execute("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='players'").fetchone(),
                  'The game database backup is missing the players table.')
        # Publish only verified snapshots, never overwriting an earlier backup.
        os.link(tmp.name, destination)
    print('Verified private database backup at', destination, flush=True)


def fetch(domain, path, *options):
    return output('curl', '-fsS', '--max-time', '20', '--noproxy', '*',
                  '--resolve', domain + ':443:127.0.0.1', *options, 'https://' + domain + path)


def verify(domain, home):
    check(fetch(domain, '/') == home, 'The main homepage changed during deployment.')
    prefix = '/opendynasty/'
    page = fetch(domain, prefix).decode()
    check('<title>OpenDynasty' in page, 'The public page did not reach OpenDynasty.')
    js = re.search(r'src="\./(assets/[\w.-]+\.js)"', page)
    check(js and len(fetch(domain, prefix + js[1])) > 1000, 'Client bundle unavailable.')
    check(json.loads(fetch(domain, prefix + 'api/session')) == {'user': None},
          'The game API did not answer at the new path.')
    check(fetch(domain, prefix + 'source.zip', '-I').lower().find(b'application/zip') >= 0,
          'The source download is missing.')
    location = fetch(domain, prefix[:-1], '-o', '/dev/null', '-w', '%{http_code} %{redirect_url}')
    check(location.decode() == '308 https://' + domain + prefix, 'Missing canonical slash redirect.')


def deploy(domain, network):
    check(re.fullmatch(r'[a-z0-9][a-z0-9.-]+', domain), 'Invalid domain.')
    release = Path.cwd()
    check(release.parent == ROOT / 'releases', 'Run the packaged launcher.')
    revision = Path('REVISION').read_text().strip()
    check(re.fullmatch('[a-f0-9]{40}', revision), 'Invalid revision.')
    networks = inspect('caddy', 'NetworkSettings.Networks')
    if network == 'auto':
        shared = set(networks) - {'bridge', 'host', 'none'}
        check(len(shared) == 1, 'Specify the existing Caddy Docker network.')
        network = shared.pop()
    check(re.fullmatch(r'[a-zA-Z0-9_.-]+', network) and network in networks
          and network not in {'bridge', 'host', 'none'}, 'Check the Caddy network.')
    config = mounted_file(inspect('caddy', 'Mounts'))
    old = config.read_bytes()
    check(output('docker', 'exec', 'caddy', 'cat', CADDY) == old, 'Stale Caddyfile mount.')
    new = insert_route(old.decode(), domain).encode()
    proxy('validate')
    home = fetch(domain, '/')
    check(len(home) > 0, 'The main site did not return a homepage.')
    current = ROOT / 'current'
    previous = current.resolve() if current.is_symlink() else None
    if previous:
        check(previous.parent == ROOT / 'releases' and previous.is_dir(), 'Unrecognized release pointer.')
    else:
        check(not current.exists(), 'Refusing to overwrite an existing deployment.')
        containers = output('docker', 'ps', '-aq', '--filter', 'label=com.docker.compose.project=' + PROJECT)
        check(not containers.strip(), 'Another deployment uses this Compose project.')
    Path('.env').write_text('OD_TAG=' + revision + '\nOD_NETWORK=' + network + '\nOD_DOMAIN=' + domain + '\n')
    compose(release, 'config', '--quiet')
    # Keep the backup completely outside the Docker build context and web roots.
    backups = ROOT / 'backups'
    backups.mkdir(mode=0o700, exist_ok=True)
    backup = backups / (release.name + '.Caddyfile')
    with backup.open('xb') as f:
        f.write(old)
    print('Caddyfile backup saved at', backup, flush=True)
    compose(release, 'build', 'game')
    if previous:
        backup_database(previous, backups / (release.name + '.campaigns.sqlite'))
    changed = False
    try:
        compose(release, 'up', '-d', '--no-build', '--wait', '--wait-timeout', '120')
        check(config.read_bytes() == old, 'Concurrent Caddy edit detected.')
        if old != new:
            changed = True
            write_config(config, new)
            proxy('validate')
            proxy('reload')
        verify(domain, home)
        link = release / 'current.next'
        link.symlink_to(release)
        link.replace(current)
    except BaseException:
        print('Deployment failed. Restoring the previous service.', file=sys.stderr)
        try:
            if changed:
                check(config.read_bytes() in (new, old), 'Concurrent edit. Review the backup before restoring.')
                write_config(config, old)
                proxy('reload')
        finally:
            if previous:
                compose(previous, 'up', '-d', '--no-build', '--wait')
            else:
                compose(release, 'down')  # preserve the world volume
        raise
    print('Verified the homepage, game, assets, redirect, API and source download.')


if __name__ == '__main__':
    os.umask(0o077)
    with (ROOT / 'deploy.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        deploy(*sys.argv[1:])
